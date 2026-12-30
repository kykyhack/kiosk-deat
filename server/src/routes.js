import path from 'node:path';
import { fileURLToPath } from 'node:url';
// Tout wout API yo: /api/auth, /api/kiosk, /api/merchant, /api/admin.
import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { q, one, id, pool, setup } from './db.js';
import { sign, need, readCustomer } from './auth.js';
import { sendSms, normalizePhone } from './sms.js';
import { bazikEnabled, createBazik } from './bazik.js';
import { menuVersion } from './menu.js';
import { computeSplit, settleMerchantCollected, settleDeatCollected, blockedMethods, walletSummary } from './wallet.js';

const digits = (s) => String(s ?? '').replace(/\D/g, '');
const now = () => Date.now();
const code6 = () => String(crypto.randomInt(100000, 1000000));
const pin4 = () => String(crypto.randomInt(1000, 10000));
const bad = (res, status, error, extra = {}) => res.status(status).json({ error, ...extra });
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const bool = (v) => (v === null || v === undefined ? null : v ? 1 : 0);

const limiter = (max, minutes = 15) => rateLimit({ windowMs: minutes * 60000, max, standardHeaders: true, legacyHeaders: false, message: { error: 'Twòp esè. Tann kèk minit.' } });

// ── Fòma done pou kliyan API a ─────────────────────────
const parseJson = (v, d) => { if (v == null) return d; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return d; } };
const fmtRestaurant = (r) => r && ({ id: r.id, name: r.name, zone: r.zone, phone: r.phone, active: !!r.active, createdAt: Number(r.created_at), commissionPct: Number(r.commission_pct || 0), fees: parseJson(r.fees, {}), channelRates: parseJson(r.channel_rates, {}), collectors: parseJson(r.collectors, {}), restrictDirect: r.restrict_direct === undefined ? true : !!r.restrict_direct, minWithdrawal: r.min_withdrawal ?? 500 });
const METHODS = ['moncash', 'natcash', 'card', 'cash'];
const pct = (v) => Math.max(0, Math.min(100, Math.round((Number(v) || 0) * 100) / 100));
/** Komisyon D-eat + lòt komisyon (frè metòd peman an) sou yon kòmand. */
function splitTotal(rest, total, method) {
  const commissionPct = Number(rest?.commission_pct || 0);
  const feePct = Number(parseJson(rest?.fees, {})[method] || 0);
  const commission = Math.round(total * commissionPct / 100);
  const fee = Math.round(total * feePct / 100);
  return { commission_pct: commissionPct, commission_amount: commission, fee_pct: feePct, fee_amount: fee, net_amount: total - commission - fee };
}
const fmtKiosk = (k, withCode = false) => k && ({
  id: k.id, ref: k.ref, restaurantId: k.restaurant_id, label: k.label, place: k.place, status: k.status, paused: !!k.paused,
  version: k.version, lastSeen: k.last_seen ? Number(k.last_seen) : null, createdAt: Number(k.created_at), ...(withCode ? { code: k.code } : {}),
});
const fmtMerchant = (m) => m && ({ id: m.id, restaurantId: m.restaurant_id, name: m.name, phone: m.phone, role: m.role, active: !!m.active, createdAt: Number(m.created_at) });
const fmtCustomer = (c) => c && ({ id: c.id, name: c.name, phone: c.phone, points: c.points, orders: c.orders_count, createdAt: Number(c.created_at) });
const fmtOrder = (o) => o && ({
  id: o.id, restaurantId: o.restaurant_id, kioskId: o.kiosk_id, number: o.number, status: o.status, type: o.type, table: o.table_label,
  customerName: o.customer_name, customerId: o.customer_id, items: typeof o.items === 'string' ? JSON.parse(o.items) : o.items,
  total: o.total, payment: { method: o.payment_method, mode: o.payment_mode }, paymentId: o.payment_id,
  collectedBy: o.collected_by, channel: o.channel, settled: !!o.settled, commissionReversed: !!o.commission_reversed,
  commissionPct: Number(o.commission_pct || 0), commission: o.commission_amount || 0, feePct: Number(o.fee_pct || 0), fee: o.fee_amount || 0, net: o.net_amount ?? o.total,
  createdAt: Number(o.created_at), updatedAt: Number(o.updated_at),
});

async function uniqueKioskCode() {
  for (;;) { const c = code6(); if (!(await one('SELECT id FROM kiosks WHERE code = ?', [c]))) return c; }
}

async function creditPoints(order) {
  if (!order.customer_id || order.points_credited) return 0;
  const pts = Math.floor(order.total / 50);
  await q('UPDATE customers SET points = points + ?, orders_count = orders_count + 1 WHERE id = ?', [pts, order.customer_id]);
  await q('UPDATE orders SET points_credited = 1 WHERE id = ?', [order.id]);
  return pts;
}

export default function routes(cfg) {
  const r = express.Router();
  const demoPayments = cfg.DEMO_PAYMENTS === '1';
  const bazik = bazikEnabled(cfg) ? createBazik(cfg) : null;
  const publicUrl = (cfg.PUBLIC_URL || 'https://kiosk.deatsfood.com').replace(/\/+$/, '');
  const lastCheck = new Map(); // pa mande Bazik plis pase yon fwa chak 3 segonn pou menm peman an
  if (bazik) console.log('[moncash] Bazik aktive');

  // Verifye yon peman MonCash dirèkteman nan Bazik epi mete l 'paid' si li bon.
  async function checkBazik(p, force = false) {
    if (!bazik || !p || p.status !== 'pending' || !p.provider_ref) return p?.status;
    const last = lastCheck.get(p.id) || 0;
    if (!force && Date.now() - last < 3000) return p.status;
    lastCheck.set(p.id, Date.now());
    let v;
    try { v = await bazik.verify(p.provider_ref); } catch (e) { console.warn('[moncash] verify:', e.message); return p.status; }
    if (v.status === 'successful') {
      if (v.amount && Math.round(v.amount) !== Number(p.amount)) {
        console.warn(`[moncash] montan pa matche pou ${p.id}: ${v.amount} != ${p.amount}`);
        await q("UPDATE payments SET status = 'failed' WHERE id = ? AND status = 'pending'", [p.id]);
        return 'failed';
      }
      await q("UPDATE payments SET status = 'paid' WHERE id = ? AND status = 'pending'", [p.id]);
      lastCheck.delete(p.id);
      return 'paid';
    }
    if (v.status === 'failed' || v.status === 'cancelled') {
      await q("UPDATE payments SET status = 'failed' WHERE id = ? AND status = 'pending'", [p.id]);
      lastCheck.delete(p.id);
      return 'failed';
    }
    return 'pending';
  }

  r.get('/health', (req, res) => res.json({ ok: true, time: now() }));

  // ══ PREMYE KONFIGIRASYON ═══════════════════════════════
  // Lè pa gen okenn super admin, sèvè a ekri yon kòd konfigirasyon nan log li yo.
  // Moun ki gen aksè nan sèvè a itilize kòd sa a pou kreye premye kont super admin nan.
  r.get('/setup/status', wrap(async (req, res) => {
    res.json({ needsSetup: (await one('SELECT COUNT(*) AS n FROM admins')).n === 0 });
  }));
  r.post('/setup', limiter(5), wrap(async (req, res) => {
    if ((await one('SELECT COUNT(*) AS n FROM admins')).n > 0) return bad(res, 409, 'Super admin nan egziste deja.');
    if (!setup.code || String(req.body.code || '').trim().toUpperCase() !== setup.code) return bad(res, 403, 'Kòd konfigirasyon an pa bon.');
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad(res, 400, 'Imèl la pa valid.');
    if (password.length < 10) return bad(res, 400, 'Modpas la dwe gen omwen 10 karaktè.');
    const a = { id: id('adm'), email, name: String(req.body.name || 'Super Admin').trim().slice(0, 120), password_hash: await bcrypt.hash(password, 12), created_at: now() };
    await q('INSERT INTO admins SET ?', [a]);
    setup.code = null;
    await q("DELETE FROM settings WHERE k = 'setup_code'").catch(() => {});
    res.json({ token: sign('super', { sub: a.id }), admin: { id: a.id, email: a.email, name: a.name } });
  }));

  // ══ AUTH ═══════════════════════════════════════════════
  r.post('/auth/super/login', limiter(10), wrap(async (req, res) => {
    const email = String(req.body.email || '').toLowerCase().trim();
    const a = await one('SELECT * FROM admins WHERE email = ?', [email]);
    if (!a || !(await bcrypt.compare(String(req.body.password || ''), a.password_hash))) return bad(res, 401, 'Imèl oswa modpas pa bon.');
    res.json({ token: sign('super', { sub: a.id }), admin: { id: a.id, email: a.email, name: a.name } });
  }));

  r.post('/auth/merchant/login', limiter(10), wrap(async (req, res) => {
    const m = await one('SELECT m.*, r.active AS r_active FROM merchants m JOIN restaurants r ON r.id = m.restaurant_id WHERE m.phone = ?', [digits(req.body.phone)]);
    if (m?.locked_until && m.locked_until > now()) return bad(res, 423, 'Kont lan bloke pou 15 minit apre twòp esè.');
    if (!m || !(await bcrypt.compare(digits(req.body.pin), m.pin_hash))) {
      if (m) {
        const fails = m.failed_attempts + 1;
        await q('UPDATE merchants SET failed_attempts = ?, locked_until = ? WHERE id = ?', [fails >= 5 ? 0 : fails, fails >= 5 ? now() + 15 * 60000 : null, m.id]);
      }
      return bad(res, 401, 'Telefòn oswa PIN pa bon.');
    }
    if (!m.active) return bad(res, 403, 'Kont sa a dezaktive. Kontakte D-eat.');
    if (!m.r_active) return bad(res, 403, 'Restoran sa a pa aktif.');
    await q('UPDATE merchants SET failed_attempts = 0, locked_until = NULL WHERE id = ?', [m.id]);
    const rest = await one('SELECT * FROM restaurants WHERE id = ?', [m.restaurant_id]);
    res.json({ token: sign('merchant', { sub: m.id, rid: m.restaurant_id }), merchant: fmtMerchant(m), restaurant: fmtRestaurant(rest) });
  }));

  // Kliyan: kòd SMS (OTP) → jeton kliyan pou sesyon kiosk la.
  r.post('/auth/customer/otp', limiter(8), need('kiosk'), wrap(async (req, res) => {
    const phone = digits(req.body.phone);
    if (phone.length !== 8) return bad(res, 400, 'Nimewo a dwe gen 8 chif.');
    const code = code6();
    await q('REPLACE INTO otps (phone, code_hash, expires_at, attempts) VALUES (?,?,?,0)', [phone, await bcrypt.hash(code, 8), now() + 5 * 60000]);
    const sent = await sendSms(cfg, `+509${phone}`, `D-eat: kòd ou se ${code}. Li valab 5 minit.`);
    res.json({ ok: true, ...(sent.dev ? { devCode: code } : {}) });
  }));

  r.post('/auth/customer/verify', limiter(15), need('kiosk'), wrap(async (req, res) => {
    const phone = digits(req.body.phone);
    const o = await one('SELECT * FROM otps WHERE phone = ?', [phone]);
    if (!o || o.expires_at < now() || o.attempts >= 5) return bad(res, 400, 'Kòd la ekspire. Mande yon lòt.');
    if (!(await bcrypt.compare(digits(req.body.code), o.code_hash))) {
      await q('UPDATE otps SET attempts = attempts + 1 WHERE phone = ?', [phone]);
      return bad(res, 400, 'Kòd la pa bon.');
    }
    await q('DELETE FROM otps WHERE phone = ?', [phone]);
    const c = await one('SELECT * FROM customers WHERE phone = ?', [phone]);
    if (c) return res.json({ isNew: false, customer: fmtCustomer(c), token: sign('customer', { sub: c.id }) });
    // Pa gen kont: yon jeton kout pou l ka kreye kont lan ak non l.
    res.json({ isNew: true, signupToken: sign('customer', { sub: null, phone }) });
  }));

  r.post('/auth/customer/register', need('kiosk'), wrap(async (req, res) => {
    const t = readCustomer(req);
    const name = String(req.body.name || '').trim().toUpperCase().slice(0, 40);
    if (!t || !t.phone || name.length < 2) return bad(res, 400, 'Enfòmasyon yo pa konplè.');
    const exists = await one('SELECT * FROM customers WHERE phone = ?', [t.phone]);
    const c = exists || { id: id('c'), name, phone: t.phone, points: 0, orders_count: 0, created_at: now() };
    if (!exists) await q('INSERT INTO customers (id, name, phone, points, orders_count, created_at) VALUES (?,?,?,?,?,?)', [c.id, c.name, c.phone, 0, 0, c.created_at]);
    res.json({ customer: fmtCustomer(c), token: sign('customer', { sub: c.id }) });
  }));

  // ══ KIOSK ═══════════════════════════════════════════════
  r.post('/kiosk/pair', limiter(10), wrap(async (req, res) => {
    const k = await one('SELECT * FROM kiosks WHERE code = ?', [digits(req.body.code)]);
    if (!k) return bad(res, 404, 'Kòd sa a pa egziste.');
    if (k.status === 'disabled') return bad(res, 403, 'Kiosk sa a dezaktive. Kontakte D-eat.');
    // Koneksyon an pa dekonekte lòt aparèy ki te deja konekte ak menm kòd la (iPad, Safari, app sou ekran dakèy...).
    // Pou dekonekte yo tout, Super Admin nan jenere yon nouvo kòd (sa chanje token_version).
    const tv = k.token_version;
    await q("UPDATE kiosks SET status = 'active', last_seen = ? WHERE id = ?", [now(), k.id]);
    const rest = await one('SELECT * FROM restaurants WHERE id = ?', [k.restaurant_id]);
    res.json({ token: sign('kiosk', { sub: k.id, rid: k.restaurant_id, tv }), kiosk: fmtKiosk({ ...k, status: 'active' }), restaurant: fmtRestaurant(rest) });
  }));

  r.get('/kiosk/me', need('kiosk'), wrap(async (req, res) => {
    await q('UPDATE kiosks SET last_seen = ? WHERE id = ?', [now(), req.kiosk.id]);
    const k = await one('SELECT * FROM kiosks WHERE id = ?', [req.kiosk.id]);
    const rest = await one('SELECT * FROM restaurants WHERE id = ?', [k.restaurant_id]);
    const overrides = await q('SELECT * FROM menu_overrides WHERE restaurant_id = ?', [k.restaurant_id]);
    res.json({ kiosk: fmtKiosk(k), restaurant: fmtRestaurant(rest), overrides: overridesMap(overrides), menuVersion: await menuVersion(k.restaurant_id), blockedMethods: await blockedMethods(rest) });
  }));

  r.post('/kiosk/payments', need('kiosk'), limiter(200), wrap(async (req, res) => {
    const amount = Math.round(Number(req.body.amount));
    const method = String(req.body.method || '');
    if (!amount || amount <= 0 || !['moncash', 'natcash', 'card'].includes(method)) return bad(res, 400, 'Peman an pa valid.');
    const mode = req.body.mode === 'phone' ? 'phone' : 'qr';
    const phone = String(req.body.phone || '').replace(/\D/g, '');
    if (mode === 'phone' && !/^\d{8}$/.test(phone)) return bad(res, 400, 'Nimewo a dwe gen 8 chif.');
    const p = { id: id('pay'), amount, method, mode };
    await q('INSERT INTO payments (id, kiosk_id, restaurant_id, amount, method, mode, status, created_at) VALUES (?,?,?,?,?,?,?,?)',
      [p.id, req.kiosk.id, req.kiosk.restaurant_id, amount, method, mode, 'pending', now()]);

    if (method === 'moncash' && bazik) {
      const rest = await one('SELECT name FROM restaurants WHERE id = ?', [req.kiosk.restaurant_id]);
      let bz;
      try {
        bz = await bazik.createPayment({
          gdes: amount, referenceId: p.id, description: `Kòmand D-eat · ${rest?.name || 'Restoran'}`,
          successUrl: `${publicUrl}/api/pay/return?p=${p.id}`, errorUrl: `${publicUrl}/api/pay/return?p=${p.id}&e=1`,
          webhookUrl: `${publicUrl}/api/webhooks/bazik`, customerName: req.body.customerName,
        });
      } catch (e) {
        await q("UPDATE payments SET status = 'failed' WHERE id = ?", [p.id]);
        console.warn('[moncash] create:', e.message);
        return bad(res, 502, 'MonCash pa disponib kounye a. Eseye ankò oswa chwazi yon lòt mwayen.');
      }
      await q('UPDATE payments SET provider_ref = ? WHERE id = ?', [bz.orderId, p.id]);
      let smsSent = false;
      if (mode === 'phone') {
        try {
          const r = await sendSms(cfg, `+509${phone}`, `D-eat: peye ${amount} HTG ak MonCash pou kòmand ou a: ${bz.redirectUrl}`);
          smsSent = !r?.dev;
        } catch (e) { console.warn('[moncash] sms:', e.message); }
      }
      return res.json({ paymentId: p.id, qrData: bz.redirectUrl, payUrl: bz.redirectUrl, live: true, smsSent });
    }
    // Lòt metòd yo (NatCash, kat) poko konekte: mòd demo.
    res.json({ paymentId: p.id, qrData: `DEAT-${method}-${p.id}`, live: false });
  }));

  r.get('/kiosk/payments/:id', need('kiosk'), wrap(async (req, res) => {
    const p = await one('SELECT * FROM payments WHERE id = ? AND kiosk_id = ?', [req.params.id, req.kiosk.id]);
    if (!p) return res.json({ status: 'failed' });
    res.json({ status: await checkBazik(p) });
  }));

  // Webhook Bazik: nou pa fè kontni an konfyans, nou toujou re-verifye ak API Bazik la.
  r.post('/webhooks/bazik', limiter(120), wrap(async (req, res) => {
    const b = req.body || {};
    const d = b.data || b;
    const ref = String(d.referenceId || d.reference_id || '');
    const orderId = String(d.orderId || d.order_id || '');
    const p = ref ? await one('SELECT * FROM payments WHERE id = ?', [ref])
      : orderId ? await one('SELECT * FROM payments WHERE provider_ref = ?', [orderId]) : null;
    if (p) await checkBazik(p, true);
    res.json({ received: true });
  }));

  // Paj MonCash la voye kliyan an la apre peman an (sou telefòn li): "Peman reyisi" + tout fich la.
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const htg = (n) => `${Number(n || 0).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} HTG`;
  const when = (ms) => new Date(Number(ms) || Date.now()).toLocaleString('fr-FR', { timeZone: 'America/Port-au-Prince', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const brandDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets');
  r.get('/pay/brand/:f', (req, res) => {
    const f = { 'deat.png': 'logo-deat.png', 'moncash.png': 'moncash.png' }[req.params.f];
    if (!f) return res.status(404).end();
    res.set('Cache-Control', 'public, max-age=86400').sendFile(path.join(brandDir, f));
  });
  r.get('/pay/return', wrap(async (req, res) => {
    const p = req.query.p ? await one('SELECT * FROM payments WHERE id = ?', [String(req.query.p)]) : null;
    const status = p ? await checkBazik(p, true) : 'failed';
    const ok = status === 'paid';
    const order = ok && p ? await one('SELECT * FROM orders WHERE payment_id = ? LIMIT 1', [p.id]) : null;
    const rest = p ? await one('SELECT name FROM restaurants WHERE id = ?', [p.restaurant_id]) : null;
    const waitingReceipt = ok && !order && Date.now() - Number(p.created_at) < 60 * 1000; // pa tann plis pase 1 minit
    let items = [];
    try { items = order ? (typeof order.items === 'string' ? JSON.parse(order.items) : order.items) || [] : []; } catch { items = []; }
    const rows = items.map((it) => `<div class="row"><div><b>${esc(it.qty)}× ${esc(it.name)}</b>${it.detail ? `<small>${esc(it.detail)}</small>` : ''}</div><span>${htg(it.unitPrice * it.qty)}</span></div>`).join('');
    const typeLabel = order ? (order.type === 'pou_pote_ale' ? 'Pou pote ale' : `Sou plas${order.table_label ? ` · Tab ${esc(order.table_label)}` : ''}`) : '';
    const head = ok
      ? `<div class="ok"><i>✓</i></div><h1>Peman reyisi!</h1><p class="sub">${htg(p.amount)} peye ak MonCash</p>`
      : status === 'pending'
        ? `<div class="wait"><i>…</i></div><h1>N ap tann konfimasyon</h1><p class="sub">Gade ekran kiosk la, l ap mete l ajou poukont li.</p>`
        : `<div class="ko"><i>×</i></div><h1>Peman an pa pase</h1><p class="sub">Retounen sou kiosk la pou eseye ankò.</p>`;
    const receipt = order ? `
      <section class="ticket">
        <div class="t-top"><span>Fich</span><strong>${esc(order.number)}</strong></div>
        <div class="meta">
          <div><span>Restoran</span><b>${esc(rest?.name || '')}</b></div>
          <div><span>Kliyan</span><b>${esc(order.customer_name)}</b></div>
          <div><span>Kòmand</span><b>${typeLabel}</b></div>
          <div><span>Dat</span><b>${when(order.created_at)}</b></div>
        </div>
        <div class="items">${rows}</div>
        <div class="total"><span>Total</span><strong>${htg(order.total)}</strong></div>
        <div class="pay"><img src="/api/pay/brand/moncash.png" alt=""><div><b>MonCash</b><small>Ref. ${esc(p.provider_ref || p.id)}</small></div><em>Peye</em></div>
      </section>
      <p class="hint">Montre fich sa a nan kès la si yo mande w li. N ap rele <b>${esc(order.customer_name)}</b> lè manje a pare.</p>
      <button onclick="window.print()">Sove / enprime fich la</button>`
      : waitingReceipt ? `<section class="ticket loading"><span class="spin"></span><p>N ap prepare fich ou…</p></section>` : '';
    res.set('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src-attr 'unsafe-inline'; base-uri 'none'; form-action 'none'");
    res.set('Content-Type', 'text/html; charset=utf-8').send(`<!doctype html><html lang="ht"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${ok ? 'Peman reyisi' : 'Peman'} · D-eat</title>${waitingReceipt || status === 'pending' ? '<meta http-equiv="refresh" content="2">' : ''}
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;font-family:Inter,system-ui,-apple-system,sans-serif;background:#F7F6F3;color:#1D2939;display:flex;justify-content:center;padding:28px 16px 40px}
main{width:100%;max-width:420px;text-align:center}.brand{height:40px;margin:0 auto 26px;display:block}
.ok,.wait,.ko{width:76px;height:76px;border-radius:50%;margin:0 auto 18px;display:flex;align-items:center;justify-content:center;font-style:normal}
.ok{background:#12B76A;box-shadow:0 10px 30px rgba(18,183,106,.35)}.wait{background:#FF5500}.ko{background:#F04438}
.ok i,.wait i,.ko i{color:#fff;font-size:38px;font-weight:800;font-style:normal;line-height:1}
h1{font-family:Montserrat,Inter,sans-serif;font-size:28px;letter-spacing:-.02em;margin:0 0 6px}.sub{margin:0 0 24px;color:#667085;font-size:16px}
.ticket{background:#fff;border-radius:22px;border:1px solid #EAECF0;text-align:left;overflow:hidden;box-shadow:0 12px 32px rgba(16,24,40,.06)}
.t-top{display:flex;justify-content:space-between;align-items:center;padding:18px 20px;background:#FFF6F0;border-bottom:1px dashed #F5C9AE}
.t-top span{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#CC4400;font-weight:700}.t-top strong{font-family:Montserrat,Inter,sans-serif;font-size:26px;letter-spacing:-.02em}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:12px 16px;padding:16px 20px;border-bottom:1px solid #F2F4F7}.meta span{display:block;font-size:12px;color:#98A2B3;margin-bottom:2px}.meta b{font-size:14px;font-weight:600}
.items{padding:6px 20px}.row{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #F2F4F7;font-variant-numeric:tabular-nums}.row:last-child{border-bottom:0}
.row b{font-weight:600;font-size:15px}.row small{display:block;color:#667085;font-size:13px;margin-top:2px}.row span{white-space:nowrap;font-weight:600}
.total{display:flex;justify-content:space-between;align-items:center;padding:16px 20px;border-top:1px dashed #EAECF0;background:#FCFCFD}.total span{color:#667085}.total strong{font-size:22px;font-variant-numeric:tabular-nums}
.pay{display:flex;align-items:center;gap:12px;padding:14px 20px;border-top:1px solid #F2F4F7}.pay img{width:36px;height:36px;border-radius:9px}.pay div{flex:1}.pay b{display:block;font-size:14px}.pay small{color:#98A2B3;font-size:12px;word-break:break-all}
.pay em{font-style:normal;font-size:12px;font-weight:700;color:#067647;background:#ECFDF3;border-radius:99px;padding:5px 10px}
.hint{color:#667085;font-size:14px;line-height:1.5;margin:18px 6px}
button{width:100%;height:50px;border-radius:14px;border:1px solid #D0D5DD;background:#fff;font:600 15px Inter,system-ui,sans-serif;color:#1D2939}
.loading{display:flex;flex-direction:column;align-items:center;padding:32px}.loading p{color:#667085;margin:12px 0 0}
.spin{width:28px;height:28px;border-radius:50%;border:3px solid #FFE1CF;border-top-color:#FF5500;animation:s 1s linear infinite}@keyframes s{to{transform:rotate(360deg)}}
@media print{body{background:#fff;padding:0}button,.hint{display:none}.ticket{box-shadow:none}}
</style></head><body><main><img class="brand" src="/api/pay/brand/deat.png" alt="D-eat">${head}${receipt}</main></body></html>`);
  }));

  r.post('/kiosk/payments/:id/cancel', need('kiosk'), wrap(async (req, res) => {
    await q("UPDATE payments SET status = 'cancelled' WHERE id = ? AND kiosk_id = ? AND status = 'pending'", [req.params.id, req.kiosk.id]);
    res.json({ ok: true });
  }));

  // Sèlman pou demo (DEMO_PAYMENTS=1): konfime yon peman san MonCash.
  r.post('/kiosk/payments/:id/demo-confirm', need('kiosk'), wrap(async (req, res) => {
    if (!demoPayments) return bad(res, 403, 'Mòd demo a pa aktif.');
    // Yon vrè peman MonCash (Bazik) pa janm ka konfime an demo.
    await q("UPDATE payments SET status = 'paid' WHERE id = ? AND kiosk_id = ? AND status = 'pending' AND provider_ref IS NULL", [req.params.id, req.kiosk.id]);
    res.json({ ok: true });
  }));

  r.post('/kiosk/orders', need('kiosk'), wrap(async (req, res) => {
    const b = req.body || {};
    const items = Array.isArray(b.items) ? b.items.slice(0, 60).map((it) => ({
      itemId: String(it.itemId || ''), name: String(it.name || '').slice(0, 120), qty: Math.max(1, Math.min(99, parseInt(it.qty, 10) || 1)),
      unitPrice: Math.max(0, Math.round(Number(it.unitPrice) || 0)), detail: it.detail ? String(it.detail).slice(0, 200) : '', selections: it.selections || {},
    })) : [];
    if (!items.length) return bad(res, 400, 'Kòmand lan vid.');
    const total = items.reduce((s, it) => s + it.unitPrice * it.qty, 0);
    const cash = b.payment?.method === 'cash';
    if (!cash) {
      const p = await one('SELECT * FROM payments WHERE id = ? AND kiosk_id = ?', [b.paymentId, req.kiosk.id]);
      if (!p || p.status !== 'paid') return bad(res, 402, 'Peman an poko konfime.');
      if (p.order_id) return bad(res, 409, 'Peman sa a deja itilize.');
      if (p.amount !== total) return bad(res, 400, 'Montan peman an pa koresponn ak kòmand lan.');
    }
    const cust = readCustomer(req);
    const customerId = cust?.sub || null;
    const restRow = await one('SELECT * FROM restaurants WHERE id = ?', [req.kiosk.restaurant_id]);
    const method = cash ? 'cash' : b.payment?.method;
    const split = computeSplit(restRow, total, method, 'kiosk');
    if (split.collected_by === 'merchant') {
      // Peman dirèk machann: bloke si limit kredi a rive.
      const blocked = await blockedMethods(restRow);
      if (blocked.includes(method)) return bad(res, 402, 'Peman sa a pa disponib pou kounye a. Chwazi yon lòt metòd.', { code: 'CREDIT_LIMIT' });
    }

    const conn = await pool.getConnection();
    let order;
    try {
      await conn.beginTransaction();
      await conn.query('UPDATE restaurants SET order_seq = order_seq + 1 WHERE id = ?', [req.kiosk.restaurant_id]);
      const [[rs]] = await conn.query('SELECT order_seq, commission_pct, fees FROM restaurants WHERE id = ?', [req.kiosk.restaurant_id]);
      const number = `K-${String(rs.order_seq % 1000).padStart(3, '0')}`;
      order = {
        id: id('ord'), restaurant_id: req.kiosk.restaurant_id, kiosk_id: req.kiosk.id, number, status: cash ? 'unpaid' : 'new',
        type: b.type === 'pou_pote_ale' ? 'pou_pote_ale' : 'sou_plas', table_label: b.table ? String(b.table).slice(0, 10) : null,
        customer_name: String(b.customerName || '').trim().toUpperCase().slice(0, 40) || 'KLIYAN', customer_id: customerId,
        items: JSON.stringify(items), total, payment_method: cash ? 'cash' : b.payment?.method, payment_mode: cash ? 'counter' : b.payment?.mode || 'qr',
        payment_id: cash ? null : b.paymentId, points_credited: 0, created_at: now(), updated_at: now(),
        ...split,
      };
      await conn.query('INSERT INTO orders SET ?', [order]);
      if (!cash) await conn.query('UPDATE payments SET order_id = ? WHERE id = ?', [order.id, b.paymentId]);
      await conn.commit();
    } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }

    if (!cash) await settleMerchantCollected(order); // MonCash/NatCash machann nan: komisyon debite touswit
    const points = cash ? Math.floor(total / 50) : await creditPoints(order);
    const payRef = cash ? null : (await one('SELECT provider_ref FROM payments WHERE id = ?', [b.paymentId]))?.provider_ref || null;
    res.json({ orderId: order.id, orderNumber: order.number, points: customerId ? points : 0, paymentRef: payRef, createdAt: order.created_at });
  }));

  // ══ MACHANN ═══════════════════════════════════════════════
  r.get('/merchant/me', need('merchant'), wrap(async (req, res) => {
    const m = await one('SELECT * FROM merchants WHERE id = ?', [req.merchant.id]);
    const rest = await one('SELECT * FROM restaurants WHERE id = ?', [m.restaurant_id]);
    const kiosks = await q('SELECT * FROM kiosks WHERE restaurant_id = ? ORDER BY created_at', [m.restaurant_id]);
    res.json({ merchant: fmtMerchant(m), restaurant: fmtRestaurant(rest), kiosks: kiosks.map((k) => fmtKiosk(k)), wallet: await walletSummary(m.restaurant_id) });
  }));

  // ── SMS kliyan: fich la touswit, epi "manje a pare" lè machann nan make l pare ──
  const smsWhen = (ms) => new Date(Number(ms) || Date.now()).toLocaleString('fr-FR', { timeZone: 'America/Port-au-Prince', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  function receiptSms(o, restName) {
    let items = [];
    try { items = (typeof o.items === 'string' ? JSON.parse(o.items) : o.items) || []; } catch { items = []; }
    const lines = items.slice(0, 4).map((it) => `${it.qty}x ${String(it.name).slice(0, 28)} ${it.unitPrice * it.qty}`);
    if (items.length > 4) lines.push(`+${items.length - 4} lòt atik`);
    const method = { moncash: 'MonCash', natcash: 'NatCash', card: 'Kat', cash: 'Kach' }[o.payment_method] || o.payment_method;
    const paid = o.status !== 'unpaid';
    const link = o.payment_id ? `\nFich: ${publicUrl}/api/pay/return?p=${o.payment_id}` : '';
    return `D-eat · ${restName}\nFich ${o.number} · ${smsWhen(o.created_at)}\n${lines.join('\n')}\nTotal: ${o.total} HTG · ${method}${paid ? ' (Peye)' : ' (peye nan kès la)'}\nN ap voye w yon SMS lè manje w pare.${link}`;
  }
  async function readySms(o) {
    if (!o.sms_phone || o.sms_ready_sent) return;
    const rest = await one('SELECT name FROM restaurants WHERE id = ?', [o.restaurant_id]);
    const where = o.type === 'sou_plas' && o.table_label ? `N ap pote l sou tab ${o.table_label}.` : `Vin chèche l nan kontwa ${rest?.name || 'restoran an'}.`;
    try {
      await sendSms(cfg, o.sms_phone, `D-eat: ${o.customer_name}, kòmand ${o.number} ou a pare! ${where}`);
      await q('UPDATE orders SET sms_ready_sent = 1 WHERE id = ?', [o.id]);
    } catch (e) { console.warn('[sms] pare:', e.message); }
  }

  r.post('/kiosk/orders/:id/sms', need('kiosk'), limiter(60), wrap(async (req, res) => {
    const o = await one('SELECT * FROM orders WHERE id = ? AND kiosk_id = ?', [req.params.id, req.kiosk.id]);
    if (!o || Date.now() - Number(o.created_at) > 60 * 60 * 1000) return bad(res, 404, 'Kòmand sa a pa disponib.');
    const to = normalizePhone(req.body.phone);
    if (!to) return bad(res, 400, 'Nimewo a pa bon. Mete 8 chif la.');
    await q('UPDATE orders SET sms_phone = ? WHERE id = ?', [to, o.id]);
    const rest = await one('SELECT name FROM restaurants WHERE id = ?', [o.restaurant_id]);
    try { await sendSms(cfg, to, receiptSms(o, rest?.name || 'Restoran')); }
    catch (e) { console.warn('[sms] fich:', e.message); return bad(res, 502, 'Nou pa t ka voye SMS la kounye a. Eseye ankò.'); }
    if (o.status === 'ready') await readySms({ ...o, sms_phone: to });
    res.json({ ok: true });
  }));

  r.get('/merchant/orders', need('merchant'), wrap(async (req, res) => {
    const since = Date.now() - 36 * 3600000;
    const rows = await q("SELECT * FROM orders WHERE restaurant_id = ? AND (created_at > ? OR status IN ('unpaid','new','preparing','ready')) ORDER BY created_at DESC LIMIT 300", [req.merchant.restaurant_id, since]);
    res.json({ orders: rows.map(fmtOrder) });
  }));

  const FLOW = { unpaid: 'new', new: 'preparing', preparing: 'ready', ready: 'done' };
  r.post('/merchant/orders/:id/advance', need('merchant'), wrap(async (req, res) => {
    const o = await one('SELECT * FROM orders WHERE id = ? AND restaurant_id = ?', [req.params.id, req.merchant.restaurant_id]);
    if (!o) return bad(res, 404, 'Kòmand sa a pa egziste.');
    const next = FLOW[o.status];
    if (!next) return bad(res, 400, 'Kòmand sa a fini deja.');
    await q('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?', [next, now(), o.id]);
    if (o.status === 'unpaid') { await creditPoints(o); await settleMerchantCollected(o); } // kach la resevwa nan kès la
    if (next === 'done') await settleDeatCollected(o); // D-eat te resevwa lajan an: wallet la kredite
    if (next === 'ready') readySms(o); // pa bloke repons lan
    res.json({ order: fmtOrder({ ...o, status: next, updated_at: now() }) });
  }));

  r.post('/merchant/pause', need('merchant'), wrap(async (req, res) => {
    await q('UPDATE kiosks SET paused = ? WHERE restaurant_id = ?', [req.body.paused ? 1 : 0, req.merchant.restaurant_id]);
    res.json({ ok: true, paused: !!req.body.paused });
  }));

  r.get('/merchant/menu-overrides', need('merchant'), wrap(async (req, res) => {
    res.json({ overrides: overridesMap(await q('SELECT * FROM menu_overrides WHERE restaurant_id = ?', [req.merchant.restaurant_id])) });
  }));

  r.put('/merchant/menu-overrides/:itemId', need('merchant'), wrap(async (req, res) => {
    const b = req.body || {};
    await q(`INSERT INTO menu_overrides (restaurant_id, item_id, available, visible_kiosk, visible_app) VALUES (?,?,?,?,?)
      ON DUPLICATE KEY UPDATE available = COALESCE(VALUES(available), available), visible_kiosk = COALESCE(VALUES(visible_kiosk), visible_kiosk), visible_app = COALESCE(VALUES(visible_app), visible_app)`,
    [req.merchant.restaurant_id, String(req.params.itemId).slice(0, 60), bool(b.available), bool(b.visibleKiosk), bool(b.visibleApp)]);
    res.json({ ok: true });
  }));

  // ══ SUPER ADMIN ═══════════════════════════════════════════════
  const admin = express.Router();
  admin.use(need('super'));

  admin.get('/overview', wrap(async (req, res) => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const [restaurants, kiosks, merchants, customers, orders] = await Promise.all([
      q('SELECT * FROM restaurants ORDER BY created_at'),
      q('SELECT * FROM kiosks ORDER BY created_at'),
      q('SELECT * FROM merchants ORDER BY created_at'),
      q('SELECT * FROM customers ORDER BY created_at DESC LIMIT 1000'),
      q('SELECT * FROM orders WHERE created_at >= ? ORDER BY created_at DESC LIMIT 2000', [start.getTime() - 7 * 864e5]),
    ]);
    res.json({
      restaurants: restaurants.map(fmtRestaurant), kiosks: kiosks.map((k) => fmtKiosk(k, true)), merchants: merchants.map(fmtMerchant),
      customers: customers.map(fmtCustomer), orders: orders.map(fmtOrder),
    });
  }));

  admin.post('/restaurants', wrap(async (req, res) => {
    const name = String(req.body.name || '').trim();
    if (!name) return bad(res, 400, 'Non restoran an obligatwa.');
    const row = { id: id('resto'), name, zone: String(req.body.zone || '').trim(), phone: digits(req.body.phone), active: 1, order_seq: 0, created_at: now(),
      commission_pct: pct(req.body.commissionPct), fees: JSON.stringify(Object.fromEntries(METHODS.map((m) => [m, pct(req.body.fees?.[m])]))) };
    await q('INSERT INTO restaurants SET ?', [row]);
    res.json({ restaurant: fmtRestaurant(row) });
  }));
  admin.patch('/restaurants/:id', wrap(async (req, res) => {
    const b = req.body; const set = {};
    if (b.name !== undefined) set.name = String(b.name).trim();
    if (b.zone !== undefined) set.zone = String(b.zone).trim();
    if (b.phone !== undefined) set.phone = digits(b.phone);
    if (b.active !== undefined) set.active = b.active ? 1 : 0;
    if (b.commissionPct !== undefined) set.commission_pct = pct(b.commissionPct);
    if (b.fees !== undefined) set.fees = JSON.stringify(Object.fromEntries(METHODS.map((m) => [m, pct(b.fees?.[m])])));
    if (b.channelRates !== undefined) set.channel_rates = JSON.stringify(Object.fromEntries(['kiosk', 'app', 'other'].map((c) => [c, b.channelRates?.[c] === '' || b.channelRates?.[c] == null ? null : pct(b.channelRates[c])])));
    if (b.collectors !== undefined) set.collectors = JSON.stringify(Object.fromEntries([...METHODS, 'other'].map((m) => [m, b.collectors?.[m] === 'merchant' ? 'merchant' : 'deat'])));
    if (b.restrictDirect !== undefined) set.restrict_direct = b.restrictDirect ? 1 : 0;
    if (b.minWithdrawal !== undefined) set.min_withdrawal = Math.max(0, Math.round(Number(b.minWithdrawal) || 0));
    if (Object.keys(set).length) await q('UPDATE restaurants SET ? WHERE id = ?', [set, req.params.id]);
    res.json({ restaurant: fmtRestaurant(await one('SELECT * FROM restaurants WHERE id = ?', [req.params.id])) });
  }));

  admin.post('/kiosks', wrap(async (req, res) => {
    const rest = await one('SELECT id FROM restaurants WHERE id = ?', [req.body.restaurantId]);
    if (!rest) return bad(res, 400, 'Chwazi yon restoran.');
    const n = (await one('SELECT COUNT(*) AS n FROM kiosks')).n + 1;
    let ref = `DE-KS-${String(n).padStart(3, '0')}`;
    while (await one('SELECT id FROM kiosks WHERE ref = ?', [ref])) ref = `DE-KS-${String(Math.floor(Math.random() * 9000) + 1000)}`;
    const row = { id: id('kiosk'), ref, restaurant_id: rest.id, label: String(req.body.label || 'Kiosk').trim().slice(0, 80), place: String(req.body.place || '').trim().slice(0, 120), code: await uniqueKioskCode(), status: 'pending', paused: 0, version: '1.0.4', token_version: 1, last_seen: null, created_at: now() };
    await q('INSERT INTO kiosks SET ?', [row]);
    res.json({ kiosk: fmtKiosk(row, true) });
  }));
  admin.patch('/kiosks/:id', wrap(async (req, res) => {
    const b = req.body; const set = {};
    if (b.label !== undefined) set.label = String(b.label).trim().slice(0, 80);
    if (b.place !== undefined) set.place = String(b.place).trim().slice(0, 120);
    if (b.restaurantId !== undefined) set.restaurant_id = b.restaurantId;
    if (b.status !== undefined && ['active', 'disabled'].includes(b.status)) set.status = b.status;
    if (Object.keys(set).length) await q('UPDATE kiosks SET ? WHERE id = ?', [set, req.params.id]);
    res.json({ kiosk: fmtKiosk(await one('SELECT * FROM kiosks WHERE id = ?', [req.params.id]), true) });
  }));
  admin.post('/kiosks/:id/code', wrap(async (req, res) => {
    const code = await uniqueKioskCode();
    // Nouvo kòd: ansyen tablèt la dekonekte (token_version chanje).
    await q('UPDATE kiosks SET code = ?, token_version = token_version + 1 WHERE id = ?', [code, req.params.id]);
    res.json({ code });
  }));
  admin.post('/kiosks/:id/restart', wrap(async (req, res) => {
    // TODO: voye yon siy relanse bay tablèt la (li tcheke /kiosk/me chak minit).
    res.json({ ok: true });
  }));
  admin.delete('/kiosks/:id', wrap(async (req, res) => {
    await q('DELETE FROM kiosks WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  }));

  admin.post('/merchants', wrap(async (req, res) => {
    const phone = digits(req.body.phone);
    const name = String(req.body.name || '').trim();
    if (phone.length !== 8 || !name) return bad(res, 400, 'Non ak telefòn (8 chif) obligatwa.');
    if (await one('SELECT id FROM merchants WHERE phone = ?', [phone])) return bad(res, 409, 'Gen yon kont ki deja itilize telefòn sa a.');
    if (!(await one('SELECT id FROM restaurants WHERE id = ?', [req.body.restaurantId]))) return bad(res, 400, 'Chwazi yon restoran.');
    const pin = pin4();
    const row = { id: id('m'), restaurant_id: req.body.restaurantId, name, phone, pin_hash: await bcrypt.hash(pin, 10), role: req.body.role === 'cashier' ? 'cashier' : 'owner', active: 1, failed_attempts: 0, locked_until: null, created_at: now() };
    await q('INSERT INTO merchants SET ?', [row]);
    res.json({ merchant: { ...fmtMerchant(row), pin } }); // PIN an montre yon sèl fwa
  }));
  admin.patch('/merchants/:id', wrap(async (req, res) => {
    if (req.body.active !== undefined) await q('UPDATE merchants SET active = ? WHERE id = ?', [req.body.active ? 1 : 0, req.params.id]);
    res.json({ merchant: fmtMerchant(await one('SELECT * FROM merchants WHERE id = ?', [req.params.id])) });
  }));
  admin.post('/merchants/:id/pin', wrap(async (req, res) => {
    const pin = pin4();
    await q('UPDATE merchants SET pin_hash = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?', [await bcrypt.hash(pin, 10), req.params.id]);
    res.json({ pin });
  }));

  r.use('/admin', admin);
  return r;
}

function overridesMap(rows) {
  const out = {};
  rows.forEach((o) => {
    const v = {};
    if (o.available !== null) v.available = !!o.available;
    if (o.visible_kiosk !== null) v.visibleKiosk = !!o.visible_kiosk;
    if (o.visible_app !== null) v.visibleApp = !!o.visible_app;
    out[o.item_id] = v;
  });
  return out;
}
