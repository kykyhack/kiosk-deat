// ─────────────────────────────────────────────────────────────
// BACKEND: yon sèl pòt pou tout ekran yo.
// - Si VITE_API_URL defini (egz. https://api...deatsfood.com/api) → API Node + MySQL.
// - Sinon → mòd demo (localStorage, menm navigatè sèlman).
// ─────────────────────────────────────────────────────────────
import * as platform from './platform.js';
import * as bus from './orderBus.js';

export const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const LIVE = !!API;

const TOKENS = 'deat-api-tokens-v1';
const tokens = () => { try { return JSON.parse(localStorage.getItem(TOKENS) || '{}'); } catch { return {}; } };
const setToken = (role, t) => { const all = tokens(); if (t) all[role] = t; else delete all[role]; try { localStorage.setItem(TOKENS, JSON.stringify(all)); } catch { /* */ } };
export const tokenFor = (role) => tokens()[role] || null;

export class ApiError extends Error { constructor(msg, status, code) { super(msg); this.status = status; this.code = code; } }

export async function call(role, method, path, body, extraHeaders = {}) {
  const t = role ? tokenFor(role) : null;
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}), ...extraHeaders },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Pa ka kontakte sèvè a. Tcheke entènèt la.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && role) setToken(role, null);
  if (!res.ok) throw new ApiError(data.error || 'Gen yon pwoblèm.', res.status, data.code);
  return data;
}
const safe = async (fn) => { try { return await fn(); } catch (e) { return { ok: false, error: e.message }; } };

/** Rele handler chak fwa done yo ka chanje (demo: evènman; live: chak `ms`). */
export function watch(handler, ms = 4000) {
  if (!LIVE) {
    const a = platform.subscribe(handler);
    const b = bus.subscribe(handler);
    return () => { a(); b(); };
  }
  const id = setInterval(handler, ms);
  return () => clearInterval(id);
}

// ══ KIOSK ═════════════════════════════════════════════
export const kiosk = {
  async binding() {
    if (!LIVE) {
      const b = platform.getBinding();
      return b ? { ...b, kiosk: { ...b.kiosk, paused: bus.isPaused() }, overrides: bus.getMenuOverrides() } : null;
    }
    if (!tokenFor('kiosk')) return null;
    try { return await call('kiosk', 'GET', '/kiosk/me'); } catch (e) { if (e.status === 401) return null; throw e; }
  },
  async pair(code) {
    if (!LIVE) return platform.pairKiosk(code);
    return safe(async () => { const r = await call(null, 'POST', '/kiosk/pair', { code }); setToken('kiosk', r.token); return { ok: true }; });
  },
  heartbeat() { if (!LIVE) platform.heartbeat(); },
};

// ══ KLIYAN ═════════════════════════════════════════════
export const customer = {
  async sendOtp(phone) {
    if (!LIVE) return platform.sendOtp(phone);
    return safe(async () => { const r = await call('kiosk', 'POST', '/auth/customer/otp', { phone }); return { ok: true, demoCode: r.devCode || null }; });
  },
  async verify(phone, code) {
    if (!LIVE) return platform.verifyOtp(phone, code);
    return safe(async () => {
      const r = await call('kiosk', 'POST', '/auth/customer/verify', { phone, code });
      return r.isNew ? { ok: true, isNew: true, signupToken: r.signupToken } : { ok: true, isNew: false, customer: { ...r.customer, token: r.token } };
    });
  },
  async register(phone, name, signupToken) {
    if (!LIVE) return platform.registerCustomer(phone, name);
    const r = await call('kiosk', 'POST', '/auth/customer/register', { name }, { 'X-Customer-Token': signupToken });
    return { ...r.customer, token: r.token };
  },
};

// ══ MACHANN ═════════════════════════════════════════════
export const merchant = {
  async session() {
    if (!LIVE) { const s = platform.merchantSession(); return s ? { ...s, kiosks: platform.getState().kiosks.filter((k) => k.restaurantId === s.restaurant.id) } : null; }
    if (!tokenFor('merchant')) return null;
    try { return await call('merchant', 'GET', '/merchant/me'); } catch (e) { if (e.status === 401) return null; throw e; }
  },
  async login(phone, pin) {
    if (!LIVE) return platform.loginMerchant(phone, pin);
    return safe(async () => { const r = await call(null, 'POST', '/auth/merchant/login', { phone, pin }); setToken('merchant', r.token); return { ok: true }; });
  },
  logout() { if (!LIVE) platform.logoutMerchant(); setToken('merchant', null); },
  async orders(restaurantId) {
    if (!LIVE) return bus.getOrders().filter((o) => (o.restaurantId || 'resto-demo') === restaurantId);
    return (await call('merchant', 'GET', '/merchant/orders')).orders;
  },
  async advance(o) {
    if (!LIVE) {
      const next = { unpaid: 'new', new: 'preparing', preparing: 'ready', ready: 'done' }[o.status];
      bus.saveOrders(bus.getOrders().map((x) => (x.id === o.id ? { ...x, status: next, updatedAt: Date.now() } : x)));
      if (o.status === 'unpaid') platform.creditCustomer(o.customerId, o.total);
      return;
    }
    await call('merchant', 'POST', `/merchant/orders/${o.id}/advance`, {});
  },
  async setPaused(paused) { if (!LIVE) return bus.setPaused(paused); return call('merchant', 'POST', '/merchant/pause', { paused }); },
  async overrides() { if (!LIVE) return bus.getMenuOverrides(); return (await call('merchant', 'GET', '/merchant/menu-overrides')).overrides; },
  async setOverride(itemId, patch) { if (!LIVE) return bus.setMenuOverride(itemId, patch); return call('merchant', 'PUT', `/merchant/menu-overrides/${encodeURIComponent(itemId)}`, patch); },
};

// ══ SUPER ADMIN ═════════════════════════════════════════════
const local = (fn) => async (...a) => fn(...a);
export const admin = {
  hasSession() { return LIVE ? !!tokenFor('super') : !!platform.superSession(); },
  async login(email, password) {
    if (!LIVE) return platform.loginSuper(email, password);
    return safe(async () => { const r = await call(null, 'POST', '/auth/super/login', { email, password }); setToken('super', r.token); return { ok: true }; });
  },
  logout() { if (!LIVE) platform.logoutSuper(); setToken('super', null); },
  async needsSetup() { if (!LIVE) return false; try { return (await call(null, 'GET', '/setup/status')).needsSetup; } catch { return false; } },
  async setup(b) { return safe(async () => { const r = await call(null, 'POST', '/setup', b); setToken('super', r.token); return { ok: true }; }); },
  async overview() {
    if (!LIVE) { const s = platform.getState(); return { ...s, orders: bus.getOrders() }; }
    return call('super', 'GET', '/admin/overview');
  },
  addRestaurant: LIVE ? async (b) => (await call('super', 'POST', '/admin/restaurants', b)).restaurant : local(platform.addRestaurant),
  updateRestaurant: LIVE ? (rid, b) => call('super', 'PATCH', `/admin/restaurants/${rid}`, b) : local(platform.updateRestaurant),
  addKiosk: LIVE ? async (b) => (await call('super', 'POST', '/admin/kiosks', b)).kiosk : local(platform.addKiosk),
  updateKiosk: LIVE ? (kid, b) => call('super', 'PATCH', `/admin/kiosks/${kid}`, b) : local(platform.updateKiosk),
  newKioskCode: LIVE ? async (kid) => (await call('super', 'POST', `/admin/kiosks/${kid}/code`, {})).code : local(platform.newKioskCode),
  restartKiosk: LIVE ? (kid) => call('super', 'POST', `/admin/kiosks/${kid}/restart`, {}) : local((kid) => platform.updateKiosk(kid, { lastSeen: Date.now() })),
  removeKiosk: LIVE ? (kid) => call('super', 'DELETE', `/admin/kiosks/${kid}`) : local(platform.removeKiosk),
  addMerchant: LIVE ? async (b) => (await call('super', 'POST', '/admin/merchants', b)).merchant : local(platform.addMerchant),
  updateMerchant: LIVE ? (mid, b) => call('super', 'PATCH', `/admin/merchants/${mid}`, b) : local(platform.updateMerchant),
  resetMerchantPin: LIVE ? async (mid) => (await call('super', 'POST', `/admin/merchants/${mid}/pin`, {})).pin : local(platform.resetMerchantPin),
  resetDemo: local(platform.resetDemo),
};

// ══ MENI (machann + super admin) ═════════════════════════
// Demo: meni an sere nan localStorage pou chak restoran (kòmanse ak meni egzanp lan).
import { sampleCategories, sampleItems } from '../data/sampleMenu.js';

const MENU_KEY = 'deat-kiosk-menu-store-v1';
const readStore = () => { try { return JSON.parse(localStorage.getItem(MENU_KEY) || '{}'); } catch { return {}; } };
const writeStore = (s) => { try { localStorage.setItem(MENU_KEY, JSON.stringify(s)); } catch { /* */ } bus.touchMenu(); };
const lid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
function localMenu(rid) {
  const s = readStore();
  if (!s[rid]) {
    const ov = bus.getMenuOverrides();
    s[rid] = {
      categories: sampleCategories.map((c, i) => ({ ...c, sort: i })),
      items: sampleItems.map((i, n) => ({ ...i, ...(ov[i.id] || {}), options: i.options || [], sort: n })),
    };
    try { localStorage.setItem(MENU_KEY, JSON.stringify(s)); } catch { /* */ }
  }
  return s[rid];
}
function localEdit(rid, fn) { const s = readStore(); s[rid] = s[rid] || localMenu(rid); const r = fn(s[rid]); writeStore(s); return r; }

export function localKioskMenu(rid) {
  const m = localMenu(rid);
  return { categories: m.categories, items: m.items.filter((i) => i.visibleKiosk !== false) };
}

/** role: 'merchant' oswa 'super' (super admin chwazi restoran an). */
export function menuApi(role, rid) {
  const qs = role === 'super' ? `?restaurantId=${encodeURIComponent(rid)}` : '';
  const body = (b) => (role === 'super' ? { ...b, restaurantId: rid } : b);
  if (!LIVE) {
    return {
      load: async () => JSON.parse(JSON.stringify(localMenu(rid))),
      addCategory: async (name) => localEdit(rid, (m) => { const c = { id: lid('cat'), name, sort: m.categories.length }; m.categories.push(c); return c; }),
      updateCategory: async (cid, patch) => localEdit(rid, (m) => { Object.assign(m.categories.find((c) => c.id === cid) || {}, patch); }),
      removeCategory: async (cid) => localEdit(rid, (m) => {
        if (m.items.some((i) => i.categoryId === cid)) throw new ApiError('Kategori sa a gen pwodui ladan l. Deplase oswa efase yo anvan.', 409);
        m.categories = m.categories.filter((c) => c.id !== cid);
      }),
      addItem: async (b) => localEdit(rid, (m) => { const it = { id: lid('item'), available: true, visibleKiosk: true, visibleApp: true, options: [], description: '', ...b }; m.items.push(it); return it; }),
      updateItem: async (iid, patch) => localEdit(rid, (m) => { Object.assign(m.items.find((i) => i.id === iid) || {}, patch); }),
      removeItem: async (iid) => localEdit(rid, (m) => { m.items = m.items.filter((i) => i.id !== iid); }),
      upload: async (dataUrl) => dataUrl,
    };
  }
  return {
    load: () => call(role, 'GET', `/menu${qs}`),
    addCategory: async (name) => (await call(role, 'POST', `/menu/categories${qs}`, body({ name }))).category,
    updateCategory: (cid, patch) => call(role, 'PATCH', `/menu/categories/${cid}${qs}`, body(patch)),
    removeCategory: (cid) => call(role, 'DELETE', `/menu/categories/${cid}${qs}`),
    addItem: async (b) => (await call(role, 'POST', `/menu/items${qs}`, body(b))).item,
    updateItem: (iid, patch) => call(role, 'PATCH', `/menu/items/${iid}${qs}`, body(patch)),
    removeItem: (iid) => call(role, 'DELETE', `/menu/items/${iid}${qs}`),
    upload: async (dataUrl) => (await call(role, 'POST', `/menu/upload${qs}`, body({ dataUrl }))).url,
  };
}
