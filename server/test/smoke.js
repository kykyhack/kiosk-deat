// Tès rapid tout chemen API a: node test/smoke.js (API a dwe ap mache).
const B = process.env.API || 'http://localhost:3900/api';
const call = async (method, path, body, token, extra = {}) => {
  const r = await fetch(B + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json(); if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${j.error}`); return j;
};
const expectFail = async (p, status) => { try { await p; throw new Error('pa t dwe pase'); } catch (e) { if (!String(e.message).includes(`→ ${status}`)) throw e; } };
const ok = (m) => console.log('✓', m);

const sa = (await call('POST', '/auth/super/login', { email: 'admin@d-eat.ht', password: process.env.ADMIN_PASSWORD || 'TestAdmin-2026!' })).token; ok('super login');
await expectFail(call('POST', '/auth/super/login', { email: 'admin@d-eat.ht', password: 'wrong' }), 401); ok('move modpas refize');
const resto = (await call('POST', '/admin/restaurants', { name: 'Restoran Tès', zone: 'Delmas', phone: '3700 1111' }, sa)).restaurant; ok('restoran kreye');
const kiosk = (await call('POST', '/admin/kiosks', { restaurantId: resto.id, label: 'Kiosk 01', place: 'Antre' }, sa)).kiosk; ok(`kiosk kreye, kòd ${kiosk.code}`);
const phone = '3' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0');
const merch = (await call('POST', '/admin/merchants', { restaurantId: resto.id, name: 'Jean Tès', phone, role: 'owner' }, sa)).merchant; ok(`machann kreye, PIN ${merch.pin}`);
await expectFail(call('GET', '/admin/overview', null, 'bad'), 401); ok('san jeton refize');

const pair = await call('POST', '/kiosk/pair', { code: kiosk.code }); const kt = pair.token; ok('kiosk konekte');
const cphone = '4' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0');
const otp = await call('POST', '/auth/customer/otp', { phone: cphone }, kt); ok(`OTP voye (dev ${otp.devCode})`);
await expectFail(call('POST', '/auth/customer/verify', { phone: cphone, code: '000000' }, kt), 400); ok('move kòd refize');
const v = await call('POST', '/auth/customer/verify', { phone: cphone, code: otp.devCode }, kt);
const reg = await call('POST', '/auth/customer/register', { name: 'Don' }, kt, { 'X-Customer-Token': v.signupToken }); ok('kliyan kreye');
const items = [{ itemId: 'griyo', name: 'Griyo', qty: 2, unitPrice: 850 }];
const pay = await call('POST', '/kiosk/payments', { amount: 1700, method: 'moncash' }, kt);
await expectFail(call('POST', '/kiosk/orders', { items, paymentId: pay.paymentId, payment: { method: 'moncash' } }, kt), 402); ok('kòmand san peman refize');
await call('POST', `/kiosk/payments/${pay.paymentId}/demo-confirm`, {}, kt);
const ord = await call('POST', '/kiosk/orders', { items, paymentId: pay.paymentId, payment: { method: 'moncash', mode: 'qr' }, type: 'sou_plas', table: 'D-07', customerName: 'Don' }, kt, { 'X-Customer-Token': reg.token }); ok(`kòmand ${ord.orderNumber}, ${ord.points} pwen`);
await expectFail(call('POST', '/kiosk/orders', { items, paymentId: pay.paymentId, payment: { method: 'moncash' } }, kt), 409); ok('menm peman 2 fwa refize');
const cash = await call('POST', '/kiosk/orders', { items: [{ itemId: 'dlo', name: 'Dlo', qty: 1, unitPrice: 100 }], payment: { method: 'cash' }, type: 'pou_pote_ale', customerName: 'Mari' }, kt); ok(`kòmand kach ${cash.orderNumber}`);

await expectFail(call('POST', '/auth/merchant/login', { phone, pin: '0000' }), 401); ok('move PIN refize');
const mt = (await call('POST', '/auth/merchant/login', { phone, pin: merch.pin })).token; ok('machann login');
const list = (await call('GET', '/merchant/orders', null, mt)).orders; ok(`machann wè ${list.length} kòmand`);
const unpaid = list.find((o) => o.status === 'unpaid');
await call('POST', `/merchant/orders/${unpaid.id}/advance`, {}, mt); ok('kach konfime → nouvo');
await call('POST', '/merchant/pause', { paused: true }, mt);
const me = await call('GET', '/kiosk/me', null, kt); if (!me.kiosk.paused) throw new Error('poz pa pase'); ok('poz rive sou kiosk la');
await call('PUT', '/merchant/menu-overrides/griyo', { available: false }, mt);
const me2 = await call('GET', '/kiosk/me', null, kt); if (me2.overrides.griyo?.available !== false) throw new Error('meni pa pase'); ok('chanjman meni rive sou kiosk la');

await call('POST', `/admin/kiosks/${kiosk.id}/code`, {}, sa);
await expectFail(call('GET', '/kiosk/me', null, kt), 401); ok('nouvo kòd dekonekte ansyen tablèt la');
const ov = await call('GET', '/admin/overview', null, sa); ok(`super admin: ${ov.restaurants.length} restoran, ${ov.kiosks.length} kiosk, ${ov.orders.length} kòmand`);
console.log('TOUT TÈS YO PASE');
