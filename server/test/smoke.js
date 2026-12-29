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

// ── Meni + komisyon ─────────────────────────
const sa2 = (await call('POST', '/auth/super/login', { email: 'admin@d-eat.ht', password: process.env.ADMIN_PASSWORD || 'TestAdmin-2026!' })).token;
const r2 = (await call('POST', '/admin/restaurants', { name: 'Resto Komisyon', zone: 'Okap', commissionPct: 12, fees: { moncash: 2, cash: 0 } }, sa2)).restaurant;
if (r2.commissionPct !== 12) throw new Error('komisyon pa sere'); ok('restoran ak komisyon 12% + MonCash 2%');
await call('PATCH', `/admin/restaurants/${r2.id}`, { commissionPct: 10 }, sa2); ok('komisyon chanje → 10%');
const cat = (await call('POST', `/menu/categories?restaurantId=${r2.id}`, { name: 'Plat', restaurantId: r2.id }, sa2)).category;
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const up = (await call('POST', `/menu/upload?restaurantId=${r2.id}`, { dataUrl: png, restaurantId: r2.id }, sa2)).url; ok(`foto monte ${up}`);
const img = await fetch(B.replace('/api', '') + up); if (img.status !== 200) throw new Error('foto pa sèvi'); ok('foto sèvi');
const item = (await call('POST', `/menu/items?restaurantId=${r2.id}`, { restaurantId: r2.id, name: 'Griyo', price: 1000, categoryId: cat.id, imageUrl: up, options: [{ label: 'Akonpayman', choices: [{ label: 'Bannann' }, { label: 'Diri', priceDelta: 100 }] }] }, sa2)).item;
ok(`super admin ajoute pwodui ${item.name} (${item.options[0].choices.length} chwa)`);
const k2 = (await call('POST', '/admin/kiosks', { restaurantId: r2.id, label: 'K', place: 'A' }, sa2)).kiosk;
const kt2 = (await call('POST', '/kiosk/pair', { code: k2.code })).token;
const km = await call('GET', '/kiosk/menu', null, kt2); if (km.items.length !== 1) throw new Error('kiosk pa wè pwodui a'); ok('kiosk wè pwodui a');
const mp2 = '3' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0');
const m2 = (await call('POST', '/admin/merchants', { restaurantId: r2.id, name: 'M', phone: mp2 }, sa2)).merchant;
const mt2 = (await call('POST', '/auth/merchant/login', { phone: mp2, pin: m2.pin })).token;
await call('PATCH', `/menu/items/${item.id}`, { price: 1200, visibleKiosk: false }, mt2); ok('machann chanje pri a epi kache l');
const km2 = await call('GET', '/kiosk/menu', null, kt2); if (km2.items.length !== 0) throw new Error('kache pa mache'); ok('pwodui kache disparèt sou kiosk');
await call('PATCH', `/menu/items/${item.id}`, { visibleKiosk: true }, mt2);
const p2 = await call('POST', '/kiosk/payments', { amount: 1000, method: 'moncash' }, kt2);
await call('POST', `/kiosk/payments/${p2.paymentId}/demo-confirm`, {}, kt2);
await call('POST', '/kiosk/orders', { items: [{ itemId: item.id, name: 'Griyo', qty: 1, unitPrice: 1000 }], paymentId: p2.paymentId, payment: { method: 'moncash' }, customerName: 'X' }, kt2);
const o2 = (await call('GET', '/merchant/orders', null, mt2)).orders[0];
if (o2.commission !== 100 || o2.fee !== 20 || o2.net !== 880) throw new Error(`komisyon pa bon: ${JSON.stringify(o2)}`); ok('kòmand 1000 → D-eat 100, frè 20, net 880');
console.log('TÈS MENI AK KOMISYON YO PASE');

// ── Wallet global ─────────────────────────
const sa3 = (await call('POST', '/auth/super/login', { email: 'admin@d-eat.ht', password: process.env.ADMIN_PASSWORD || 'TestAdmin-2026!' })).token;
const r3 = (await call('POST', '/admin/restaurants', { name: 'Resto Wallet', zone: 'PAP' }, sa3)).restaurant;
await call('PATCH', `/admin/restaurants/${r3.id}`, { commissionPct: 5, collectors: { cash: 'merchant', moncash: 'deat', natcash: 'merchant', card: 'deat' } }, sa3);
await call('PATCH', `/admin/wallet/${r3.id}`, { creditLimit: 150 }, sa3);
const k3 = (await call('POST', '/admin/kiosks', { restaurantId: r3.id, label: 'K', place: 'A' }, sa3)).kiosk;
const kt3 = (await call('POST', '/kiosk/pair', { code: k3.code })).token;
const mp3 = '3' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0');
const m3 = (await call('POST', '/admin/merchants', { restaurantId: r3.id, name: 'W', phone: mp3 }, sa3)).merchant;
const mt3 = (await call('POST', '/auth/merchant/login', { phone: mp3, pin: m3.pin })).token;
const it2000 = [{ itemId: 'x', name: 'Plat', qty: 1, unitPrice: 2000 }];
const wal = async () => (await call('GET', '/merchant/wallet', null, mt3)).summary;
// Senaryo A: kach
await call('POST', '/kiosk/orders', { items: it2000, payment: { method: 'cash' }, customerName: 'A' }, kt3);
let wo = (await call('GET', '/merchant/orders', null, mt3)).orders.find((o) => o.status === 'unpaid');
await call('POST', `/merchant/orders/${wo.id}/advance`, {}, mt3);
let wb = await wal(); if (wb.balance !== -100) throw new Error(`A: ${wb.balance}`); ok('Senaryo A: kach 2000 → wallet −100 (komisyon 5%)');
// Senaryo B: MonCash D-eat
const p3 = await call('POST', '/kiosk/payments', { amount: 2000, method: 'moncash' }, kt3);
await call('POST', `/kiosk/payments/${p3.paymentId}/demo-confirm`, {}, kt3);
await call('POST', '/kiosk/orders', { items: it2000, paymentId: p3.paymentId, payment: { method: 'moncash' }, customerName: 'B' }, kt3);
wb = await wal(); if (wb.pending !== 1900) throw new Error(`pending ${wb.pending}`); ok('Senaryo B: 1900 HTG an atant jiskaske kòmand lan fini');
wo = (await call('GET', '/merchant/orders', null, mt3)).orders.find((o) => o.customerName === 'B');
for (let i = 0; i < 3; i++) await call('POST', `/merchant/orders/${wo.id}/advance`, {}, mt3);
wb = await wal(); if (wb.balance !== 1800 || wb.pending !== 0) throw new Error(`B: ${wb.balance}`); ok('Senaryo B: kòmand fini → +1900, balans 1800 (dèt la rekipere)');
// Retrè
await expectFail(call('POST', '/merchant/wallet/withdraw', { amount: 5000 }, mt3), 400); ok('retrè pi gwo pase balans refize');
const wd = await call('POST', '/merchant/wallet/withdraw', { amount: 1000, method: 'moncash', account: '37000000' }, mt3);
wb = await wal(); if (wb.balance !== 800) throw new Error('hold'); ok('retrè 1000 kenbe → balans 800');
await call('POST', `/admin/requests/${wd.requestId}/reject`, { note: 'test' }, sa3);
wb = await wal(); if (wb.balance !== 1800) throw new Error('reject'); ok('retrè refize → lajan retounen (liy ranvèsman)');
const wd2 = await call('POST', '/merchant/wallet/withdraw', { amount: 1800 }, mt3);
await call('POST', `/admin/requests/${wd2.requestId}/approve`, {}, sa3);
wb = await wal(); if (wb.balance !== 0 || wb.totalWithdrawals !== 1800) throw new Error(`approve ${JSON.stringify(wb)}`); ok('retrè 1800 apwouve → balans 0');
await expectFail(call('POST', '/merchant/wallet/withdraw', { amount: 600 }, mt3), 409); ok('retrè bloke lè balans 0');
// Limit kredi
for (const n of ['C1', 'C2']) {
  await call('POST', '/kiosk/orders', { items: it2000, payment: { method: 'cash' }, customerName: n }, kt3);
  const u = (await call('GET', '/merchant/orders', null, mt3)).orders.find((o) => o.customerName === n);
  await call('POST', `/merchant/orders/${u.id}/advance`, {}, mt3);
}
wb = await wal(); if (wb.balance !== -200 || !wb.directPaymentsBlocked) throw new Error(`limit ${JSON.stringify(wb)}`); ok('balans −200 < limit −150 → peman dirèk bloke');
const me3 = await call('GET', '/kiosk/me', null, kt3); if (!me3.blockedMethods.includes('cash')) throw new Error('kiosk pa bloke kach'); ok('kiosk la kache kach ak NatCash machann');
await expectFail(call('POST', '/kiosk/orders', { items: it2000, payment: { method: 'cash' }, customerName: 'C3' }, kt3), 402); ok('nouvo kòmand kach refize (402)');
// Rechaj
const rc = (await call('POST', '/merchant/wallet/recharge', { amount: 500, method: 'moncash' }, mt3)).request;
await call('POST', `/merchant/wallet/recharge/${rc.id}/demo-confirm`, {}, mt3);
wb = await wal(); if (wb.balance !== 300) throw new Error('recharge'); ok('rechaj 500 → balans 300, peman dirèk debloke');
// Ranbousman + doub
const c1 = (await call('GET', '/merchant/orders', null, mt3)).orders.find((o) => o.customerName === 'C1');
await call('POST', `/admin/orders/${c1.id}/refund`, { note: 'erè' }, sa3);
await expectFail(call('POST', `/admin/orders/${c1.id}/refund`, {}, sa3), 409);
wb = await wal(); if (wb.balance !== 400) throw new Error(`refund ${wb.balance}`); ok('ranbousman kach → komisyon retounen +100, pa gen doub');
const txs = (await call('GET', `/admin/wallet/${r3.id}/transactions`, null, sa3)).transactions;
const keys = new Set(); for (const t of txs) { if (t.balanceAfter !== t.balanceBefore + t.amount) throw new Error('balans liy'); }
ok(`rejis: ${txs.length} liy, chak balans aprè = avan + montan`);
const fin = await call('GET', '/admin/finance', null, sa3); ok(`finans: ${fin.wallets.length} wallet, ${fin.requests.length} demann an atant`);
console.log('TÈS WALLET YO PASE');
