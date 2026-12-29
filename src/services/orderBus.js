// ─────────────────────────────────────────────────────────────
// BIS KÒMAND (demo)
// Pou demo a, kiosk kliyan an ak tablo machann nan pataje kòmand yo
// atravè navigatè a (localStorage + BroadcastChannel). Sa mache lè toude
// louvri nan menm navigatè a (de onglè). Lè n konekte ak D-eat, se backend
// la (Firebase) ki ap fè travay sa a, e fichye sa a ap ranplase.
// ─────────────────────────────────────────────────────────────

const ORDERS_KEY = 'deat-kiosk-orders-v1';
const COUNTER_KEY = 'deat-kiosk-counter-v1';
const PAUSE_KEY = 'deat-kiosk-paused-v1';
const MENU_KEY = 'deat-kiosk-menu-v1';

let channel = null;
try { channel = new BroadcastChannel('deat-kiosk'); } catch { channel = null; }

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}

function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* depo navigatè a bloke */ }
}

function notify(type) {
  try { channel?.postMessage({ type }); } catch { /* ignore */ }
}

export function nextOrderNumber() {
  const n = read(COUNTER_KEY, 45) + 1;
  write(COUNTER_KEY, n);
  return 'K-' + String(n).padStart(3, '0');
}

export function getOrders() {
  return read(ORDERS_KEY, []);
}

export function saveOrders(orders) {
  write(ORDERS_KEY, orders);
  notify('orders');
}

/** Ajoute yon kòmand ki fin peye (kiosk kliyan an rele sa). */
export function publishOrder(order) {
  const orders = getOrders();
  orders.push(order);
  saveOrders(orders);
}

export function isPaused() {
  return read(PAUSE_KEY, false) === true;
}

export function setPaused(value) {
  write(PAUSE_KEY, !!value);
  notify('pause');
}

/** Chanjman machann nan fè sou meni an: { [itemId]: { available, visibleKiosk, visibleApp } } */
export function getMenuOverrides() {
  return read(MENU_KEY, {});
}

export function setMenuOverride(itemId, patch) {
  const all = getMenuOverrides();
  all[itemId] = { ...(all[itemId] || {}), ...patch };
  write(MENU_KEY, all);
  notify('menu');
}

/** Koute chanjman (lòt onglè oswa menm onglè). Retounen yon fonksyon pou sispann koute. */
export function subscribe(handler) {
  const onMsg = (e) => handler(e?.data?.type || 'orders');
  const onStorage = (e) => {
    if (e.key === ORDERS_KEY) handler('orders');
    if (e.key === PAUSE_KEY) handler('pause');
    if (e.key === MENU_KEY) handler('menu');
  };
  channel?.addEventListener('message', onMsg);
  window.addEventListener('storage', onStorage);
  return () => {
    channel?.removeEventListener('message', onMsg);
    window.removeEventListener('storage', onStorage);
  };
}

/** Nimewo kòmann ki pral vini an, san l pa konsome l (pou afiche sèlman). */
export function peekOrderNumber() {
  return `K-${String(read(COUNTER_KEY, 45) + 1).padStart(3, '0')}`;
}

/** Di kiosk yo meni an chanje (demo). */
export function touchMenu() {
  notify('menu');
}
