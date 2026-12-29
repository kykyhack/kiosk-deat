// ─────────────────────────────────────────────────────────────
// PLATFÒM D-EAT (DEMO)
// Restoran, kiosk, kont machann, kont kliyan ak sesyon yo.
// Pou kounye a tout bagay sere nan localStorage navigatè a (demo sèlman).
// Jou n ap konekte ak Firebase:
//   - restoran / kiosk / machann / kliyan → koleksyon Firestore
//   - login machann ak super admin → Firebase Auth (pa janm sere modpas an klè)
//   - kòd SMS kliyan → Firebase Auth telefòn (OTP)
// ─────────────────────────────────────────────────────────────

const KEY = 'deat-platform-v1';
const BINDING_KEY = 'deat-kiosk-binding-v1';
const SESSION_KEY = 'deat-sessions-v1';
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('deat-platform') : null;

const read = (k, f) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } };
const uid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const digits = (s) => String(s || '').replace(/\D/g, '');
const code6 = () => String(Math.floor(100000 + Math.random() * 900000));

// Kont demo yo. Nan vrè sistèm nan, se Firebase Auth ki verifye yo.
export const DEMO = {
  superEmail: 'admin@d-eat.ht',
  superPassword: 'deat2026',
  merchantPhone: '37000000',
  merchantPin: '1234',
  kioskCode: '482913',
};

function seed() {
  const now = Date.now();
  return {
    restaurants: [
      { id: 'resto-demo', name: 'Restoran Lakay', zone: 'Pétion-Ville', phone: '37000000', active: true, commissionPct: 10, fees: { moncash: 1, natcash: 1, card: 3, cash: 0 }, createdAt: now - 864e5 * 40 },
      { id: 'resto-cap', name: 'Bon Gou Okap', zone: 'Cap-Haïtien', phone: '38000000', active: true, commissionPct: 12, fees: { moncash: 1, natcash: 1, card: 3, cash: 0 }, createdAt: now - 864e5 * 12 },
    ],
    kiosks: [
      { id: 'kiosk-1', ref: 'DE-KS-001', restaurantId: 'resto-demo', label: 'Kiosk 01', place: 'Antre prensipal', code: DEMO.kioskCode, status: 'active', version: '1.0.4', lastSeen: now, createdAt: now - 864e5 * 40 },
      { id: 'kiosk-2', ref: 'DE-KS-002', restaurantId: 'resto-demo', label: 'Kiosk 02', place: 'Zòn kesye', code: '615204', status: 'active', version: '1.0.4', lastSeen: now - 6e4, createdAt: now - 864e5 * 30 },
      { id: 'kiosk-3', ref: 'DE-KS-003', restaurantId: 'resto-demo', label: 'Kiosk 03', place: 'Teras', code: '730118', status: 'active', version: '1.0.4', lastSeen: now - 3e5, createdAt: now - 864e5 * 20 },
      { id: 'kiosk-4', ref: 'DE-KS-004', restaurantId: 'resto-demo', label: 'Kiosk 04', place: 'Dezyèm antre', code: '904377', status: 'active', version: '1.0.3', lastSeen: now - 72e5, createdAt: now - 864e5 * 8 },
      { id: 'kiosk-5', ref: 'DE-KS-005', restaurantId: 'resto-cap', label: 'Kiosk 01', place: 'Sal prensipal', code: '228461', status: 'active', version: '1.0.4', lastSeen: now - 9e5, createdAt: now - 864e5 * 10 },
    ],
    merchants: [
      { id: 'm-1', restaurantId: 'resto-demo', name: 'Jean Lakay', phone: DEMO.merchantPhone, pin: DEMO.merchantPin, role: 'owner', active: true, createdAt: now - 864e5 * 40 },
      { id: 'm-2', restaurantId: 'resto-demo', name: 'Rose Kesye', phone: '37111111', pin: '4321', role: 'cashier', active: true, createdAt: now - 864e5 * 20 },
      { id: 'm-3', restaurantId: 'resto-cap', name: 'Pierre Okap', phone: '38111111', pin: '2468', role: 'owner', active: true, createdAt: now - 864e5 * 12 },
    ],
    customers: [
      { id: 'c-1', name: 'DON', phone: '41000000', points: 130, orders: 6, createdAt: now - 864e5 * 25 },
      { id: 'c-2', name: 'NADÈGE', phone: '42000000', points: 54, orders: 3, createdAt: now - 864e5 * 9 },
      { id: 'c-3', name: 'MARI', phone: '43000000', points: 18, orders: 1, createdAt: now - 864e5 * 2 },
    ],
    seq: 5,
  };
}

export function getState() {
  let s = read(KEY, null);
  if (!s) { s = seed(); write(KEY, s); }
  return s;
}
function save(s) { write(KEY, s); try { channel?.postMessage('platform'); } catch { /* */ } }
function mutate(fn) { const s = getState(); const r = fn(s); save(s); return r; }

export function subscribe(handler) {
  const onMsg = () => handler();
  const onStorage = (e) => { if (e.key === KEY || e.key === BINDING_KEY) handler(); };
  channel?.addEventListener('message', onMsg);
  window.addEventListener('storage', onStorage);
  return () => { channel?.removeEventListener('message', onMsg); window.removeEventListener('storage', onStorage); };
}

export function resetDemo() { save(seed()); }

// ── Restoran ─────────────────────────
export const restaurantById = (id) => getState().restaurants.find((r) => r.id === id) || null;
export function addRestaurant({ name, zone, phone, commissionPct = 0, fees = {} }) {
  return mutate((s) => { const r = { id: uid('resto'), name: name.trim(), zone: zone.trim(), phone: digits(phone), active: true, commissionPct: Number(commissionPct) || 0, fees, createdAt: Date.now() }; s.restaurants.push(r); return r; });
}
export function updateRestaurant(id, patch) { mutate((s) => { const r = s.restaurants.find((x) => x.id === id); if (r) Object.assign(r, patch); }); }

// ── Kiosk ─────────────────────────
function uniqueCode(s) { let c; do { c = code6(); } while (s.kiosks.some((k) => k.code === c)); return c; }
export function addKiosk({ restaurantId, label, place }) {
  return mutate((s) => {
    s.seq = (s.seq || s.kiosks.length) + 1;
    const k = { id: uid('kiosk'), ref: `DE-KS-${String(s.seq).padStart(3, '0')}`, restaurantId, label: label.trim(), place: place.trim(), code: uniqueCode(s), status: 'pending', version: '1.0.4', lastSeen: null, createdAt: Date.now() };
    s.kiosks.push(k); return k;
  });
}
export function updateKiosk(id, patch) { mutate((s) => { const k = s.kiosks.find((x) => x.id === id); if (k) Object.assign(k, patch); }); }
export function newKioskCode(id) { return mutate((s) => { const k = s.kiosks.find((x) => x.id === id); if (!k) return null; k.code = uniqueCode(s); return k.code; }); }
export function removeKiosk(id) { mutate((s) => { s.kiosks = s.kiosks.filter((k) => k.id !== id); }); }

/** Online si kiosk la te bay siy lavi nan 10 dènye minit yo. */
export function kioskOnline(k) { return k.status === 'active' && k.lastSeen && Date.now() - k.lastSeen < 10 * 60000; }

// Koneksyon aparèy la: tablèt la antre kòd 6 chif la yon sèl fwa.
export function pairKiosk(code) {
  const c = digits(code);
  return mutate((s) => {
    const k = s.kiosks.find((x) => x.code === c);
    if (!k) return { ok: false, error: 'Kòd sa a pa egziste.' };
    if (k.status === 'disabled') return { ok: false, error: 'Kiosk sa a dezaktive. Kontakte D-eat.' };
    if (k.status === 'pending') k.status = 'active';
    k.lastSeen = Date.now();
    write(BINDING_KEY, { kioskId: k.id, pairedAt: Date.now() });
    return { ok: true, kiosk: k };
  });
}
export function getBinding() {
  const b = read(BINDING_KEY, null);
  if (!b) return null;
  const k = getState().kiosks.find((x) => x.id === b.kioskId);
  return k ? { kiosk: k, restaurant: restaurantById(k.restaurantId) } : null;
}
export function unpairKiosk() { try { localStorage.removeItem(BINDING_KEY); } catch { /* */ } }
export function heartbeat() { const b = read(BINDING_KEY, null); if (b) updateKiosk(b.kioskId, { lastSeen: Date.now() }); }

// ── Machann ─────────────────────────
export function addMerchant({ restaurantId, name, phone, role }) {
  return mutate((s) => {
    const pin = String(Math.floor(1000 + Math.random() * 9000));
    const m = { id: uid('m'), restaurantId, name: name.trim(), phone: digits(phone), pin, role, active: true, createdAt: Date.now() };
    s.merchants.push(m); return m;
  });
}
export function updateMerchant(id, patch) { mutate((s) => { const m = s.merchants.find((x) => x.id === id); if (m) Object.assign(m, patch); }); }
export function resetMerchantPin(id) { return mutate((s) => { const m = s.merchants.find((x) => x.id === id); if (!m) return null; m.pin = String(Math.floor(1000 + Math.random() * 9000)); return m.pin; }); }

// ── Sesyon ─────────────────────────
const sessions = () => read(SESSION_KEY, {});
const setSession = (kind, v) => { const s = sessions(); if (v) s[kind] = v; else delete s[kind]; write(SESSION_KEY, s); };

export function loginMerchant(phone, pin) {
  const m = getState().merchants.find((x) => x.phone === digits(phone));
  if (!m || m.pin !== digits(pin)) return { ok: false, error: 'Telefòn oswa PIN pa bon.' };
  if (!m.active) return { ok: false, error: 'Kont sa a dezaktive. Kontakte D-eat.' };
  const r = restaurantById(m.restaurantId);
  if (!r || !r.active) return { ok: false, error: 'Restoran sa a pa aktif.' };
  setSession('merchant', { merchantId: m.id, at: Date.now() });
  return { ok: true, merchant: m, restaurant: r };
}
export function merchantSession() {
  const s = sessions().merchant;
  if (!s) return null;
  const m = getState().merchants.find((x) => x.id === s.merchantId);
  if (!m || !m.active) return null;
  return { merchant: m, restaurant: restaurantById(m.restaurantId) };
}
export const logoutMerchant = () => setSession('merchant', null);

export function loginSuper(email, password) {
  if (String(email).trim().toLowerCase() !== DEMO.superEmail || password !== DEMO.superPassword) return { ok: false, error: 'Imèl oswa modpas pa bon.' };
  setSession('super', { email: DEMO.superEmail, at: Date.now() });
  return { ok: true };
}
export const superSession = () => sessions().super || null;
export const logoutSuper = () => setSession('super', null);

// ── Kliyan (login sou kiosk la ak telefòn + kòd SMS) ─────────────────────────
const otps = new Map();
export function sendOtp(phone) {
  const p = digits(phone);
  const c = code6();
  otps.set(p, { code: c, at: Date.now() });
  // TODO D-eat: voye SMS la tout bon (Firebase Auth telefòn). Demo: nou retounen kòd la pou montre l.
  return { ok: true, demoCode: c };
}
export function verifyOtp(phone, code) {
  const p = digits(phone);
  const o = otps.get(p);
  if (!o || o.code !== digits(code) || Date.now() - o.at > 5 * 60000) return { ok: false, error: 'Kòd la pa bon.' };
  otps.delete(p);
  const c = getState().customers.find((x) => x.phone === p);
  return { ok: true, customer: c || null, isNew: !c };
}
export function registerCustomer(phone, name) {
  return mutate((s) => { const c = { id: uid('c'), name: name.trim().toUpperCase(), phone: digits(phone), points: 0, orders: 0, createdAt: Date.now() }; s.customers.push(c); return c; });
}
export function creditCustomer(customerId, total) {
  if (!customerId) return 0;
  const pts = Math.floor(total / 50);
  mutate((s) => { const c = s.customers.find((x) => x.id === customerId); if (c) { c.points += pts; c.orders += 1; } });
  return pts;
}
export const customerById = (id) => getState().customers.find((c) => c.id === id) || null;
