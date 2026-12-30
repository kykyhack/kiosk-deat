// ─────────────────────────────────────────────────────────────
// KONEKTÈ D-EAT
// Se sèl kote kiosk la pale ak backend. Rès aplikasyon an pa konnen
// kijan done yo estoke. Jou n ap konekte ak D-eat (Firebase), se sèlman
// fonksyon sa yo pou ranplase; ekran yo pa bezwen chanje.
//
// Règ enpòtan: kòmand lan voye bay machann nan (submitOrder) SÈLMAN
// apre peman an konfime (getPaymentStatus === 'paid').
// ─────────────────────────────────────────────────────────────

import { sampleRestaurant, sampleCategories, sampleItems } from '../data/sampleMenu.js';
import { nextOrderNumber, publishOrder, getMenuOverrides } from './orderBus.js';
import { getBinding, creditCustomer } from './platform.js';
import { LIVE, call, kiosk as kioskApi, merchant as merchantApi, localKioskMenu } from './backend.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Mòd demo: peman yo konfime otomatikman apre DEMO_PAY_MS milisegond.
export const DEMO_MODE = !LIVE || import.meta.env.VITE_DEMO_PAYMENTS === '1';
const DEMO_PAY_MS = 6000;

const payments = new Map();

/** Meni konplè a (pou tablo machann nan), ak chanjman machann nan fè yo. */
export async function getFullMenu() {
  const ov = LIVE ? await merchantApi.overrides() : getMenuOverrides();
  return { categories: sampleCategories, items: applyOverrides(sampleItems, ov) };
}

function applyOverrides(items, overrides) {
  const ov = overrides || getMenuOverrides();
  return items.map((i) => ({ ...i, ...(ov[i.id] || {}) }));
}

/** Enfòmasyon restoran kiosk la mare ak li a. */
export async function getRestaurant() {
  // TODO D-eat: li restoran an selon kioskId ki sere sou aparèy la apre koneksyon (pairing).
  if (LIVE) {
    const b = await kioskApi.binding();
    if (!b) return sampleRestaurant;
    return { ...sampleRestaurant, id: b.restaurant.id, name: b.restaurant.name, area: b.restaurant.zone, kioskId: b.kiosk.id, kioskLabel: b.kiosk.label, blockedMethods: b.blockedMethods || [] };
  }
  await wait(150);
  const b = getBinding();
  if (!b || !b.restaurant) return sampleRestaurant;
  return { ...sampleRestaurant, id: b.restaurant.id, name: b.restaurant.name, area: b.restaurant.zone, kioskId: b.kiosk.id, kioskLabel: b.kiosk.label };
}

/** Meni an: kategori + plat ki vizib sou kiosk la. */
export async function getMenu() {
  // Meni restoran an (machann nan oswa Super Admin nan jere l). Kiosk la montre sèlman plat ki vizib sou kiosk.
  if (LIVE) {
    const m = await call('kiosk', 'GET', '/kiosk/menu');
    return { categories: m.categories, items: m.items.map((i) => ({ ...i, options: i.options || [] })) };
  }
  await wait(150);
  const b = getBinding();
  return localKioskMenu(b?.restaurant?.id || 'resto-demo');
}

/**
 * Kòmanse yon peman.
 * @param {{ amount:number, method:'moncash'|'natcash'|'card', mode?:'qr'|'phone', phone?:string }} req
 * @returns {Promise<{ paymentId:string, qrData?:string }>}
 */
export async function startPayment(req) {
  // TODO D-eat: rele API MonCash / NatCash (QR oswa demann sou nimewo) oswa terminal kat la.
  if (LIVE) return call('kiosk', 'POST', '/kiosk/payments', { amount: req.amount, method: req.method, mode: req.mode, phone: req.phone, customerName: req.customerName });
  await wait(400);
  const paymentId = 'pay_' + Date.now();
  payments.set(paymentId, { ...req, status: 'pending', startedAt: Date.now() });
  return { paymentId, qrData: req.mode === 'qr' ? `DEMO-${req.method}-${req.amount}` : undefined };
}

/** Estati yon peman: 'pending' | 'paid' | 'failed' | 'cancelled'. */
export async function getPaymentStatus(paymentId) {
  // TODO D-eat: verifye estati a sou sèvè a (pa janm fè kliyan an konfyans sèlman).
  if (LIVE) return (await call('kiosk', 'GET', `/kiosk/payments/${paymentId}`)).status;
  await wait(150);
  const p = payments.get(paymentId);
  if (!p) return 'failed';
  if (p.status === 'pending' && DEMO_MODE && Date.now() - p.startedAt > DEMO_PAY_MS) p.status = 'paid';
  return p.status;
}

/** Anile yon peman ki poko fini. */
export async function cancelPayment(paymentId) {
  if (LIVE) { await call('kiosk', 'POST', `/kiosk/payments/${paymentId}/cancel`, {}).catch(() => {}); return; }
  const p = payments.get(paymentId);
  if (p && p.status === 'pending') p.status = 'cancelled';
}

/** Sèlman pou demo: fòse yon peman konfime. */
export function simulatePaid(paymentId) {
  if (LIVE) { call('kiosk', 'POST', `/kiosk/payments/${paymentId}/demo-confirm`, {}).catch(() => {}); return; }
  const p = payments.get(paymentId);
  if (p) p.status = 'paid';
}

/**
 * Voye kòmand lan bay machann nan (tablèt + web) apre peman konfime.
 * @returns {Promise<{ orderId:string, orderNumber:string }>}
 */
export async function submitOrder(order, paymentId, opts = {}) {
  // TODO D-eat: ekri kòmand lan nan koleksyon kòmand D-eat la ak source: 'kiosk',
  // type (sou_plas / pou_pote_ale), customerName, table, paymentId.
  if (LIVE) {
    const { customerToken, ...clean } = order;
    const r = await call('kiosk', 'POST', '/kiosk/orders', { ...clean, paymentId }, customerToken ? { 'X-Customer-Token': customerToken } : {});
    return { orderId: r.orderId, orderNumber: r.orderNumber, order, paymentId, points: r.points, paymentRef: r.paymentRef, createdAt: r.createdAt };
  }
  await wait(500);
  const orderId = 'ord_' + Date.now();
  const orderNumber = nextOrderNumber();
  // Demo: kòmand lan parèt sou tablo machann nan (machann.html) nan menm navigatè a.
  const { customerToken, ...stored } = order; // eslint-disable-line no-unused-vars
  publishOrder({ ...stored, id: orderId, number: orderNumber, paymentId, status: opts.unpaid ? 'unpaid' : 'new', createdAt: Date.now() });
  // Pwen bonis: kont kliyan an jwenn pwen yo lè peman an konfime (kach: lè kesye a konfime).
  const points = opts.unpaid ? Math.floor(order.total / 50) : creditCustomer(order.customerId, order.total);
  return { orderId, orderNumber, order, paymentId, points: order.customerId ? points : 0 };
}

/** Voye yon SMS bay kliyan an lè manje a pare (opsyonèl). */
export async function registerSms(orderId, phone) {
  if (LIVE) return call('kiosk', 'POST', `/kiosk/orders/${orderId}/sms`, { phone });
  await wait(300);
  return { ok: true, orderId, phone };
}
