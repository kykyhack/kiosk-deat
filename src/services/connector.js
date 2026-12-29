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

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Mòd demo: peman yo konfime otomatikman apre DEMO_PAY_MS milisegond.
export const DEMO_MODE = true;
const DEMO_PAY_MS = 6000;

const payments = new Map();

/** Meni konplè a (pou tablo machann nan), ak chanjman machann nan fè yo. */
export async function getFullMenu() {
  return { categories: sampleCategories, items: applyOverrides(sampleItems) };
}

function applyOverrides(items) {
  const ov = getMenuOverrides();
  return items.map((i) => ({ ...i, ...(ov[i.id] || {}) }));
}

/** Enfòmasyon restoran kiosk la mare ak li a. */
export async function getRestaurant() {
  // TODO D-eat: li restoran an selon kioskId ki sere sou aparèy la apre koneksyon (pairing).
  await wait(150);
  const b = getBinding();
  if (!b || !b.restaurant) return sampleRestaurant;
  return { ...sampleRestaurant, id: b.restaurant.id, name: b.restaurant.name, area: b.restaurant.zone, kioskId: b.kiosk.id, kioskLabel: b.kiosk.label };
}

/** Meni an: kategori + plat ki vizib sou kiosk la. */
export async function getMenu() {
  // TODO D-eat: menm meni ak app la, filtre ak visibleKiosk. Koute chanjman an tan reyèl si posib.
  await wait(200);
  return {
    categories: sampleCategories,
    items: applyOverrides(sampleItems).filter((i) => i.visibleKiosk),
  };
}

/**
 * Kòmanse yon peman.
 * @param {{ amount:number, method:'moncash'|'natcash'|'card', mode?:'qr'|'phone', phone?:string }} req
 * @returns {Promise<{ paymentId:string, qrData?:string }>}
 */
export async function startPayment(req) {
  // TODO D-eat: rele API MonCash / NatCash (QR oswa demann sou nimewo) oswa terminal kat la.
  await wait(400);
  const paymentId = 'pay_' + Date.now();
  payments.set(paymentId, { ...req, status: 'pending', startedAt: Date.now() });
  return { paymentId, qrData: req.mode === 'qr' ? `DEMO-${req.method}-${req.amount}` : undefined };
}

/** Estati yon peman: 'pending' | 'paid' | 'failed' | 'cancelled'. */
export async function getPaymentStatus(paymentId) {
  // TODO D-eat: verifye estati a sou sèvè a (pa janm fè kliyan an konfyans sèlman).
  await wait(150);
  const p = payments.get(paymentId);
  if (!p) return 'failed';
  if (p.status === 'pending' && DEMO_MODE && Date.now() - p.startedAt > DEMO_PAY_MS) p.status = 'paid';
  return p.status;
}

/** Anile yon peman ki poko fini. */
export async function cancelPayment(paymentId) {
  const p = payments.get(paymentId);
  if (p && p.status === 'pending') p.status = 'cancelled';
}

/** Sèlman pou demo: fòse yon peman konfime. */
export function simulatePaid(paymentId) {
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
  await wait(500);
  const orderId = 'ord_' + Date.now();
  const orderNumber = nextOrderNumber();
  // Demo: kòmand lan parèt sou tablo machann nan (machann.html) nan menm navigatè a.
  publishOrder({ ...order, id: orderId, number: orderNumber, paymentId, status: opts.unpaid ? 'unpaid' : 'new', createdAt: Date.now() });
  // Pwen bonis: kont kliyan an jwenn pwen yo lè peman an konfime (kach: lè kesye a konfime).
  const points = opts.unpaid ? Math.floor(order.total / 50) : creditCustomer(order.customerId, order.total);
  return { orderId, orderNumber, order, paymentId, points: order.customerId ? points : 0 };
}

/** Voye yon SMS bay kliyan an lè manje a pare (opsyonèl). */
export async function registerSms(orderId, phone) {
  // TODO D-eat: anrejistre nimewo a sou kòmand lan.
  await wait(300);
  return { ok: true, orderId, phone };
}
