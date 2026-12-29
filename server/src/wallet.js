// ─────────────────────────────────────────────────────────────
// WALLET GLOBAL MACHANN + REJIS TRANZAKSYON (ledger)
// - Chak mouvman lajan = yon liy nan wallet_transactions (pa janm efase, pa janm modifye montan).
// - idem_key inik: menm evènman pa ka kredite oswa debite 2 fwa.
// - Ranbousman / anilasyon = nouvo liy ki ranvèse ansyen an.
// Senaryo A: machann nan resevwa lajan an (kach, MonCash pa l…) → komisyon debite nan wallet la.
// Senaryo B: D-eat resevwa lajan an → wallet la kredite (total − komisyon − frè) lè kòmand lan fini.
// ─────────────────────────────────────────────────────────────
import express from 'express';
import crypto from 'node:crypto';
import { pool, q, one, id } from './db.js';
import { need } from './auth.js';

const now = () => Date.now();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const bad = (res, status, error, code) => res.status(status).json({ error, code });
const parse = (v, d) => { if (v == null) return d; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return d; } };
const DEFAULT_CREDIT = 2000; // limit kredi pa defo pou nouvo wallet yo (HTG)
export const METHODS = ['cash', 'moncash', 'natcash', 'card', 'other'];
export const CHANNELS = ['kiosk', 'app', 'other'];

/** Kiyès ki resevwa lajan an pou yon metòd (paramèt restoran an). */
export function collectorFor(rest, method) {
  const c = parse(rest?.collectors, {});
  if (c[method] === 'merchant' || c[method] === 'deat') return c[method];
  return method === 'cash' ? 'merchant' : 'deat';
}

/** Pousantaj komisyon selon kanal la (kiosk, app…), sinon pousantaj jeneral la. */
export function rateFor(rest, channel) {
  const r = parse(rest?.channel_rates, {});
  const v = r[channel];
  return v === undefined || v === null || v === '' ? Number(rest?.commission_pct || 0) : Number(v);
}

/** Kalkil yon kòmand: komisyon, frè (sèlman lè D-eat resevwa) ak efè sou wallet la. */
export function computeSplit(rest, total, method, channel) {
  const collectedBy = collectorFor(rest, method);
  const pct = rateFor(rest, channel);
  const commission = Math.round(total * pct / 100);
  const feePct = collectedBy === 'deat' ? Number(parse(rest?.fees, {})[method] || 0) : 0;
  const fee = Math.round(total * feePct / 100);
  return {
    collected_by: collectedBy, channel,
    commission_pct: pct, commission_amount: commission, fee_pct: feePct, fee_amount: fee,
    net_amount: total - commission - fee,
  };
}

async function walletRow(conn, rid) {
  await conn.query('INSERT IGNORE INTO wallets (restaurant_id, balance, credit_limit, updated_at) VALUES (?,0,?,?)', [rid, DEFAULT_CREDIT, now()]);
  const [[w]] = await conn.query('SELECT * FROM wallets WHERE restaurant_id = ? FOR UPDATE', [rid]);
  return w;
}

/**
 * Anrejistre yon mouvman nan rejis la (nan yon tranzaksyon MySQL).
 * Si idem_key la egziste deja, li pa fè anyen epi li retounen liy ki te la a.
 */
export async function postTx(tx, existingConn) {
  const conn = existingConn || await pool.getConnection();
  try {
    if (!existingConn) await conn.beginTransaction();
    const [[dup]] = await conn.query('SELECT * FROM wallet_transactions WHERE idem_key = ?', [tx.idem_key]);
    if (dup) { if (!existingConn) await conn.commit(); return { tx: dup, duplicate: true }; }
    const w = await walletRow(conn, tx.restaurant_id);
    const before = w.balance;
    const after = before + tx.amount;
    const row = {
      id: tx.id || id('tx'), restaurant_id: tx.restaurant_id, order_id: tx.order_id || null, order_number: tx.order_number || null,
      type: tx.type, channel: tx.channel || null, payment_method: tx.payment_method || null, collected_by: tx.collected_by || null,
      gross: tx.gross || 0, commission_pct: tx.commission_pct || 0, commission_amount: tx.commission_amount || 0, fee_amount: tx.fee_amount || 0,
      amount: tx.amount, balance_before: before, balance_after: after, status: tx.status || 'completed', idem_key: tx.idem_key,
      reverses_id: tx.reverses_id || null, note: tx.note ? String(tx.note).slice(0, 300) : null, created_by: tx.created_by || 'system', created_at: now(),
    };
    await conn.query('INSERT INTO wallet_transactions SET ?', [row]);
    await conn.query('UPDATE wallets SET balance = ?, updated_at = ? WHERE restaurant_id = ?', [after, now(), tx.restaurant_id]);
    if (!existingConn) await conn.commit();
    return { tx: row, duplicate: false };
  } catch (e) {
    if (!existingConn) await conn.rollback();
    throw e;
  } finally {
    if (!existingConn) conn.release();
  }
}

const channelLabel = async (o) => {
  if (o.channel !== 'kiosk' || !o.kiosk_id) return o.channel === 'app' ? 'App D-eat' : o.channel;
  const k = await one('SELECT label, place FROM kiosks WHERE id = ?', [o.kiosk_id]);
  return k ? `${k.label}${k.place ? ` · ${k.place}` : ''}` : 'Kiosk';
};

/** Lè peman an konfime e se machann nan ki resevwa l: debite komisyon an. */
export async function settleMerchantCollected(o) {
  if (o.collected_by !== 'merchant' || !o.commission_amount) return null;
  return postTx({
    restaurant_id: o.restaurant_id, order_id: o.id, order_number: o.number, type: 'commission_debit', channel: await channelLabel(o),
    payment_method: o.payment_method, collected_by: 'merchant', gross: o.total, commission_pct: o.commission_pct, commission_amount: o.commission_amount,
    amount: -o.commission_amount, idem_key: `order:${o.id}:commission`, note: 'Komisyon D-eat sou yon peman machann nan resevwa',
  });
}

/** Lè kòmand lan fini e se D-eat ki te resevwa lajan an: kredite wallet la (net). */
export async function settleDeatCollected(o) {
  if (o.collected_by !== 'deat' || o.settled) return null;
  const r = await postTx({
    restaurant_id: o.restaurant_id, order_id: o.id, order_number: o.number, type: 'sale_credit', channel: await channelLabel(o),
    payment_method: o.payment_method, collected_by: 'deat', gross: o.total, commission_pct: o.commission_pct, commission_amount: o.commission_amount,
    fee_amount: o.fee_amount, amount: o.net_amount, idem_key: `order:${o.id}:credit`, note: 'Lavant D-eat resevwa, mwens komisyon ak frè',
  });
  await q('UPDATE orders SET settled = 1 WHERE id = ?', [o.id]);
  return r;
}

/** Eta wallet la: tout chif yo. */
export async function walletSummary(rid) {
  const rest = await one('SELECT * FROM restaurants WHERE id = ?', [rid]);
  const w = (await one('SELECT * FROM wallets WHERE restaurant_id = ?', [rid])) || { balance: 0, credit_limit: DEFAULT_CREDIT };
  const pending = await one("SELECT COALESCE(SUM(net_amount),0) AS v, COUNT(*) AS n FROM orders WHERE restaurant_id = ? AND collected_by = 'deat' AND settled = 0 AND status IN ('new','preparing','ready')", [rid]);
  const sales = await one("SELECT COALESCE(SUM(total),0) AS v, COUNT(*) AS n FROM orders WHERE restaurant_id = ? AND status NOT IN ('unpaid','cancelled')", [rid]);
  const com = await one(`SELECT
      COALESCE(SUM(CASE WHEN type IN ('commission_debit','sale_credit','external_sale') THEN commission_amount + fee_amount ELSE 0 END),0) AS earned,
      COALESCE(SUM(CASE WHEN type = 'commission_reversal' THEN commission_amount ELSE 0 END),0) AS reversed,
      COALESCE(SUM(CASE WHEN type = 'withdrawal' AND status IN ('completed','pending') THEN -amount ELSE 0 END),0) AS withdrawals
    FROM wallet_transactions WHERE restaurant_id = ?`, [rid]);
  const balance = w.balance;
  const creditLimit = w.credit_limit;
  const pendingWithdrawals = await one("SELECT COALESCE(SUM(amount),0) AS v FROM wallet_requests WHERE restaurant_id = ? AND kind = 'withdrawal' AND status = 'pending'", [rid]);
  // Bloke sèlman lè balans lan negatif epi li rive nan limit kredi a.
  const blocked = !!rest?.restrict_direct && balance < 0 && balance <= -creditLimit;
  return {
    balance,
    available: Math.max(0, balance),
    pending: Number(pending.v),
    pendingOrders: pending.n,
    outstanding: Math.max(0, -balance),
    creditLimit,
    creditUsedPct: creditLimit ? Math.min(100, Math.round(Math.max(0, -balance) / creditLimit * 100)) : 0,
    totalSales: Number(sales.v),
    totalOrders: sales.n,
    totalCommission: Number(com.earned) - Number(com.reversed),
    totalWithdrawals: Number(com.withdrawals),
    pendingWithdrawals: Number(pendingWithdrawals.v),
    canWithdraw: balance > 0,
    directPaymentsBlocked: blocked,
    minWithdrawal: rest?.min_withdrawal ?? 500,
  };
}

/** Metòd machann nan resevwa ki bloke paske limit kredi a rive. */
export async function blockedMethods(rest) {
  const s = await walletSummary(rest.id);
  if (!s.directPaymentsBlocked) return [];
  return METHODS.filter((m) => collectorFor(rest, m) === 'merchant');
}

/** Analiz peman: pa metòd, separe sa machann nan resevwa ak sa D-eat resevwa. */
async function analytics(rid, from, to) {
  const rows = await q(`SELECT payment_method AS method, collected_by AS collector, COUNT(*) AS n, COALESCE(SUM(total),0) AS gross,
      COALESCE(SUM(commission_amount + fee_amount),0) AS commission
    FROM orders WHERE restaurant_id = ? AND status NOT IN ('unpaid','cancelled') AND created_at BETWEEN ? AND ?
    GROUP BY payment_method, collected_by`, [rid, from, to]);
  const daily = await q(`SELECT FLOOR((created_at - ?) / 86400000) AS d, collected_by AS collector, COALESCE(SUM(total),0) AS gross
    FROM orders WHERE restaurant_id = ? AND status NOT IN ('unpaid','cancelled') AND created_at BETWEEN ? AND ?
    GROUP BY d, collected_by`, [from, rid, from, to]);
  return { byMethod: rows.map((r) => ({ ...r, gross: Number(r.gross), commission: Number(r.commission) })), daily: daily.map((r) => ({ day: Number(r.d), collector: r.collector, gross: Number(r.gross) })) };
}

const range = (req) => {
  const to = Number(req.query.to) || now();
  const from = Number(req.query.from) || to - 30 * 864e5;
  return { from, to };
};

const fmtTx = (t) => ({
  id: t.id, orderId: t.order_id, orderNumber: t.order_number, type: t.type, channel: t.channel, paymentMethod: t.payment_method, collectedBy: t.collected_by,
  gross: t.gross, commissionPct: Number(t.commission_pct), commission: t.commission_amount, fee: t.fee_amount, amount: t.amount,
  balanceBefore: t.balance_before, balanceAfter: t.balance_after, status: t.status, reversesId: t.reverses_id, note: t.note, createdBy: t.created_by, createdAt: Number(t.created_at),
});
const fmtReq = (r) => ({ id: r.id, restaurantId: r.restaurant_id, kind: r.kind, amount: r.amount, method: r.method, account: r.account, status: r.status, note: r.note, createdAt: Number(r.created_at), decidedAt: r.decided_at ? Number(r.decided_at) : null, decidedBy: r.decided_by });

export function walletRoutes(cfg) {
  const r = express.Router();
  const demo = cfg.DEMO_PAYMENTS === '1';

  async function listTx(rid, req) {
    const { from, to } = range(req);
    const rows = await q('SELECT * FROM wallet_transactions WHERE restaurant_id = ? AND created_at BETWEEN ? AND ? ORDER BY created_at DESC, id DESC LIMIT 2000', [rid, from, to]);
    return rows.map(fmtTx);
  }

  // ── Machann ─────────────────────
  r.get('/merchant/wallet', need('merchant'), wrap(async (req, res) => {
    const rid = req.merchant.restaurant_id;
    const { from, to } = range(req);
    const requests = await q('SELECT * FROM wallet_requests WHERE restaurant_id = ? ORDER BY created_at DESC LIMIT 50', [rid]);
    const rest = await one('SELECT * FROM restaurants WHERE id = ?', [rid]);
    res.json({
      summary: await walletSummary(rid), analytics: await analytics(rid, from, to), requests: requests.map(fmtReq),
      settings: { collectors: Object.fromEntries(METHODS.map((m) => [m, collectorFor(rest, m)])), rates: Object.fromEntries(CHANNELS.map((c) => [c, rateFor(rest, c)])) },
      from, to,
    });
  }));

  r.get('/merchant/wallet/transactions', need('merchant'), wrap(async (req, res) => {
    res.json({ transactions: await listTx(req.merchant.restaurant_id, req) });
  }));

  r.post('/merchant/wallet/withdraw', need('merchant'), wrap(async (req, res) => {
    const rid = req.merchant.restaurant_id;
    const amount = Math.round(Number(req.body.amount));
    const s = await walletSummary(rid);
    if (!s.canWithdraw) return bad(res, 409, 'Retrè yo bloke pandan balans lan negatif oswa zewo.', 'NEGATIVE');
    if (!amount || amount < s.minWithdrawal) return bad(res, 400, `Montan minimòm pou yon retrè se ${s.minWithdrawal} HTG.`);
    if (amount > s.available) return bad(res, 400, 'Montan an depase balans disponib la.');
    const reqId = id('wr');
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const { tx } = await postTx({ restaurant_id: rid, type: 'withdrawal', amount: -amount, payment_method: String(req.body.method || 'moncash'), status: 'pending', idem_key: `withdrawal:${reqId}`, note: 'Retrè ap tann apwobasyon D-eat', created_by: `merchant:${req.merchant.id}` }, conn);
      await conn.query('INSERT INTO wallet_requests SET ?', [{ id: reqId, restaurant_id: rid, kind: 'withdrawal', amount, method: String(req.body.method || 'moncash').slice(0, 20), account: String(req.body.account || '').slice(0, 80), status: 'pending', tx_id: tx.id, created_at: now() }]);
      await conn.commit();
    } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
    res.json({ ok: true, requestId: reqId });
  }));

  r.post('/merchant/wallet/recharge', need('merchant'), wrap(async (req, res) => {
    const amount = Math.round(Number(req.body.amount));
    if (!amount || amount < 100) return bad(res, 400, 'Montan minimòm pou rechaje se 100 HTG.');
    const row = { id: id('wr'), restaurant_id: req.merchant.restaurant_id, kind: 'recharge', amount, method: String(req.body.method || 'moncash').slice(0, 20), status: 'pending', created_at: now() };
    await q('INSERT INTO wallet_requests SET ?', [row]);
    // TODO: kòmanse peman MonCash/NatCash pou rechaj la; webhook la konfime l.
    res.json({ ok: true, request: fmtReq(row), demo });
  }));

  r.post('/merchant/wallet/recharge/:id/demo-confirm', need('merchant'), wrap(async (req, res) => {
    if (!demo) return bad(res, 403, 'Mòd demo a pa aktif.');
    const w = await one("SELECT * FROM wallet_requests WHERE id = ? AND restaurant_id = ? AND kind = 'recharge' AND status = 'pending'", [req.params.id, req.merchant.restaurant_id]);
    if (!w) return bad(res, 404, 'Demann sa a pa egziste.');
    await approveRecharge(w, 'demo');
    res.json({ ok: true });
  }));

  async function approveRecharge(w, by) {
    const { tx } = await postTx({ restaurant_id: w.restaurant_id, type: 'recharge', amount: w.amount, payment_method: w.method, collected_by: 'deat', idem_key: `recharge:${w.id}`, note: 'Rechaj wallet', created_by: by });
    await q("UPDATE wallet_requests SET status = 'approved', tx_id = ?, decided_at = ?, decided_by = ? WHERE id = ?", [tx.id, now(), by, w.id]);
  }

  // ── Super admin ─────────────────────
  const admin = express.Router();
  admin.use(need('super'));

  admin.get('/finance', wrap(async (req, res) => {
    const rests = await q('SELECT * FROM restaurants ORDER BY name');
    const wallets = [];
    for (const rest of rests) wallets.push({ restaurantId: rest.id, name: rest.name, zone: rest.zone, ...(await walletSummary(rest.id)) });
    const requests = await q("SELECT * FROM wallet_requests WHERE status = 'pending' ORDER BY created_at");
    const { from, to } = range(req);
    const totals = await one(`SELECT COALESCE(SUM(total),0) AS gross, COALESCE(SUM(commission_amount),0) AS commission, COALESCE(SUM(fee_amount),0) AS fees, COUNT(*) AS n,
        COALESCE(SUM(CASE WHEN collected_by='merchant' THEN total ELSE 0 END),0) AS merchantCollected,
        COALESCE(SUM(CASE WHEN collected_by='deat' THEN total ELSE 0 END),0) AS deatCollected
      FROM orders WHERE status NOT IN ('unpaid','cancelled') AND created_at BETWEEN ? AND ?`, [from, to]);
    const daily = await q(`SELECT FLOOR((created_at - ?) / 86400000) AS d, COALESCE(SUM(total),0) AS gross, COALESCE(SUM(commission_amount + fee_amount),0) AS commission
      FROM orders WHERE status NOT IN ('unpaid','cancelled') AND created_at BETWEEN ? AND ? GROUP BY d`, [from, from, to]);
    res.json({ wallets, requests: requests.map(fmtReq), totals: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, Number(v)])), daily: daily.map((x) => ({ day: Number(x.d), gross: Number(x.gross), commission: Number(x.commission) })), from, to });
  }));

  admin.get('/wallet/:rid/transactions', wrap(async (req, res) => {
    res.json({ transactions: await listTx(req.params.rid, req), summary: await walletSummary(req.params.rid) });
  }));

  admin.patch('/wallet/:rid', wrap(async (req, res) => {
    const conn = await pool.getConnection();
    try { await walletRow(conn, req.params.rid); } finally { conn.release(); }
    if (req.body.creditLimit !== undefined) await q('UPDATE wallets SET credit_limit = ?, updated_at = ? WHERE restaurant_id = ?', [Math.max(0, Math.round(Number(req.body.creditLimit) || 0)), now(), req.params.rid]);
    res.json({ summary: await walletSummary(req.params.rid) });
  }));

  admin.post('/wallet/:rid/adjust', wrap(async (req, res) => {
    const amount = Math.round(Number(req.body.amount));
    const note = String(req.body.note || '').trim();
    if (!amount || !note) return bad(res, 400, 'Montan ak rezon ajisteman an obligatwa.');
    const { tx } = await postTx({ restaurant_id: req.params.rid, type: 'adjustment', amount, idem_key: `adjust:${crypto.randomUUID()}`, note, created_by: `super:${req.auth.sub}` });
    res.json({ transaction: fmtTx(tx) });
  }));

  admin.post('/requests/:id/approve', wrap(async (req, res) => {
    const w = await one("SELECT * FROM wallet_requests WHERE id = ? AND status = 'pending'", [req.params.id]);
    if (!w) return bad(res, 404, 'Demann sa a pa egziste oswa li deja trete.');
    const by = `super:${req.auth.sub}`;
    if (w.kind === 'recharge') await approveRecharge(w, by);
    else {
      await q("UPDATE wallet_transactions SET status = 'completed' WHERE id = ? AND status = 'pending'", [w.tx_id]);
      await q("UPDATE wallet_requests SET status = 'approved', decided_at = ?, decided_by = ?, note = ? WHERE id = ?", [now(), by, String(req.body.note || '').slice(0, 300) || null, w.id]);
    }
    res.json({ ok: true });
  }));

  admin.post('/requests/:id/reject', wrap(async (req, res) => {
    const w = await one("SELECT * FROM wallet_requests WHERE id = ? AND status = 'pending'", [req.params.id]);
    if (!w) return bad(res, 404, 'Demann sa a pa egziste oswa li deja trete.');
    const by = `super:${req.auth.sub}`;
    if (w.kind === 'withdrawal' && w.tx_id) {
      // Lajan ki te kenbe a retounen nan wallet la ak yon liy ranvèsman.
      await postTx({ restaurant_id: w.restaurant_id, type: 'withdrawal_reversal', amount: w.amount, reverses_id: w.tx_id, idem_key: `withdrawal:${w.id}:reversal`, note: 'Retrè refize: lajan an retounen', created_by: by });
      await q("UPDATE wallet_transactions SET status = 'reversed' WHERE id = ?", [w.tx_id]);
    }
    await q("UPDATE wallet_requests SET status = 'rejected', decided_at = ?, decided_by = ?, note = ? WHERE id = ?", [now(), by, String(req.body.note || '').slice(0, 300) || null, w.id]);
    res.json({ ok: true });
  }));

  // Ranbousman: anile kòmand lan epi ranvèse efè li sou wallet la.
  admin.post('/orders/:id/refund', wrap(async (req, res) => {
    const o = await one('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!o) return bad(res, 404, 'Kòmand sa a pa egziste.');
    if (o.status === 'cancelled') return bad(res, 409, 'Kòmand sa a deja ranbouse.');
    const by = `super:${req.auth.sub}`;
    const note = String(req.body.note || 'Ranbousman').slice(0, 300);
    if (o.collected_by === 'deat' && o.settled) {
      const orig = await one('SELECT id FROM wallet_transactions WHERE idem_key = ?', [`order:${o.id}:credit`]);
      await postTx({ restaurant_id: o.restaurant_id, order_id: o.id, order_number: o.number, type: 'refund', payment_method: o.payment_method, collected_by: 'deat', gross: o.total, amount: -o.net_amount, reverses_id: orig?.id, idem_key: `order:${o.id}:refund`, note, created_by: by });
    } else if (o.collected_by === 'merchant' && !o.commission_reversed && ['new', 'preparing', 'ready', 'done'].includes(o.status)) {
      const orig = await one('SELECT id FROM wallet_transactions WHERE idem_key = ?', [`order:${o.id}:commission`]);
      if (orig) await postTx({ restaurant_id: o.restaurant_id, order_id: o.id, order_number: o.number, type: 'commission_reversal', payment_method: o.payment_method, collected_by: 'merchant', gross: o.total, commission_pct: o.commission_pct, commission_amount: o.commission_amount, amount: o.commission_amount, reverses_id: orig.id, idem_key: `order:${o.id}:commission_reversal`, note: `${note} (komisyon retounen)`, created_by: by });
      await q('UPDATE orders SET commission_reversed = 1 WHERE id = ?', [o.id]);
    }
    await q("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?", [now(), o.id]);
    res.json({ ok: true });
  }));

  // Ranvèse sèlman komisyon an (egz. jès komèsyal), kòmand lan rete valab.
  admin.post('/orders/:id/reverse-commission', wrap(async (req, res) => {
    const o = await one('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!o) return bad(res, 404, 'Kòmand sa a pa egziste.');
    if (o.commission_reversed) return bad(res, 409, 'Komisyon sa a deja ranvèse.');
    const key = o.collected_by === 'deat' ? `order:${o.id}:credit` : `order:${o.id}:commission`;
    const orig = await one('SELECT id FROM wallet_transactions WHERE idem_key = ?', [key]);
    if (!orig) return bad(res, 409, 'Kòmand sa a poko regle nan wallet la.');
    await postTx({ restaurant_id: o.restaurant_id, order_id: o.id, order_number: o.number, type: 'commission_reversal', payment_method: o.payment_method, collected_by: o.collected_by, gross: o.total, commission_pct: o.commission_pct, commission_amount: o.commission_amount + (o.collected_by === 'deat' ? o.fee_amount : 0), amount: o.commission_amount + (o.collected_by === 'deat' ? o.fee_amount : 0), reverses_id: orig.id, idem_key: `order:${o.id}:commission_reversal`, note: String(req.body.note || 'Komisyon ranvèse').slice(0, 300), created_by: `super:${req.auth.sub}` });
    await q('UPDATE orders SET commission_reversed = 1 WHERE id = ?', [o.id]);
    res.json({ ok: true });
  }));

  r.use('/admin', admin);

  // ── Lòt kanal D-eat (app, sit…) ─────────────────────
  // Sistèm D-eat la voye chak lavant ki fini isit la pou l antre nan menm wallet la.
  r.post('/integrations/orders', wrap(async (req, res) => {
    if (!cfg.INTEGRATION_KEY || req.headers['x-api-key'] !== cfg.INTEGRATION_KEY) return bad(res, 401, 'Kle API a pa bon.');
    const b = req.body || {};
    const rest = await one('SELECT * FROM restaurants WHERE id = ?', [b.restaurantId]);
    const total = Math.round(Number(b.total));
    const externalId = String(b.externalId || '').slice(0, 80);
    if (!rest || !total || !externalId) return bad(res, 400, 'restaurantId, externalId ak total obligatwa.');
    const method = METHODS.includes(b.paymentMethod) ? b.paymentMethod : 'other';
    const channel = CHANNELS.includes(b.channel) ? b.channel : 'app';
    const s = computeSplit(rest, total, method, channel);
    if (b.collectedBy === 'merchant' || b.collectedBy === 'deat') s.collected_by = b.collectedBy;
    if (s.collected_by === 'merchant') { s.fee_amount = 0; s.net_amount = total - s.commission_amount; }
    const amount = s.collected_by === 'merchant' ? -s.commission_amount : s.net_amount;
    const { tx, duplicate } = await postTx({
      restaurant_id: rest.id, type: 'external_sale', channel: channel === 'app' ? 'App D-eat' : channel, payment_method: method, collected_by: s.collected_by,
      gross: total, commission_pct: s.commission_pct, commission_amount: s.commission_amount, fee_amount: s.fee_amount, amount,
      idem_key: `ext:${externalId}`, note: `Kòmand ${channel} #${externalId}`,
    });
    res.json({ ok: true, duplicate, transaction: fmtTx(tx) });
  }));

  return r;
}
