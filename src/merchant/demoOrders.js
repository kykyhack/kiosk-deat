// Kòmand egzanp pou tablo machann nan louvri ak yon vrè sitiyasyon travay.
// Yo make demo: true. Kòmand ki soti nan kiosk kliyan an pa gen demo.

const min = 60 * 1000;

export function makeDemoOrders(now = Date.now()) {
  const o = (number, status, agoMin, type, customerName, table, items, method) => {
    const total = items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
    return {
      id: 'demo_' + number,
      number,
      status,
      demo: true,
      createdAt: now - agoMin * min,
      acceptedAt: status !== 'new' ? now - (agoMin - 1) * min : null,
      readyAt: status === 'ready' ? now - 2 * min : null,
      source: 'kiosk',
      type,
      customerName,
      table,
      items,
      subtotal: total,
      total,
      payment: { method, mode: method === 'card' ? 'card' : 'qr' },
    };
  };
  return [
    o('K-039', 'ready', 16, 'sou_plas', 'MARI', 'D-07', [
      { name: 'Poul nan sòs', qty: 1, unitPrice: 700, detail: 'Diri ak pwa' },
      { name: 'Dlo', qty: 2, unitPrice: 100, detail: '' },
    ], 'natcash'),
    o('K-040', 'ready', 14, 'pou_pote_ale', 'JEAN', null, [
      { name: 'Tasso kabrit', qty: 1, unitPrice: 950, detail: 'Bannann peze' },
      { name: 'Ji grenadya', qty: 1, unitPrice: 300, detail: 'Glase' },
    ], 'moncash'),
    o('K-041', 'preparing', 10, 'sou_plas', 'ROSE', 'D-12', [
      { name: 'Griyo ak bannann peze', qty: 2, unitPrice: 850, detail: 'Bannann peze · pa mete pikliz' },
      { name: 'Ji grenadya', qty: 2, unitPrice: 300, detail: 'San glas' },
    ], 'card'),
    o('K-042', 'preparing', 8, 'pou_pote_ale', 'PIERRE', null, [
      { name: 'Pwason gwo sèl', qty: 1, unitPrice: 1100, detail: 'Frit lamveritab' },
    ], 'moncash'),
    o('K-043', 'new', 3, 'sou_plas', 'DON', 'D-03', [
      { name: 'Diri djon djon', qty: 1, unitPrice: 650, detail: '' },
      { name: 'Legim ak diri blan', qty: 1, unitPrice: 600, detail: '' },
    ], 'moncash'),
    o('K-044', 'new', 1, 'pou_pote_ale', 'NADÈGE', null, [
      { name: 'Griyo ak bannann peze', qty: 1, unitPrice: 850, detail: 'Diri ak pwa' },
      { name: 'Labouyi bannann', qty: 1, unitPrice: 250, detail: '' },
    ], 'natcash'),
    o('K-045', 'unpaid', 0, 'sou_plas', 'WIDLINE', 'D-09', [
      { name: 'Tasso kabrit', qty: 1, unitPrice: 950, detail: 'Diri ak pwa' },
      { name: 'Ji grenadya', qty: 1, unitPrice: 300, detail: 'Glase' },
    ], 'cash'),
    o('K-031', 'done', 95, 'sou_plas', 'LUC', 'D-21', [
      { name: 'Tasso kabrit', qty: 2, unitPrice: 950, detail: 'Diri ak pwa' },
    ], 'card'),
    o('K-034', 'done', 70, 'pou_pote_ale', 'SOPHIE', null, [
      { name: 'Poul nan sòs', qty: 1, unitPrice: 700, detail: '' },
      { name: 'Ji kowosòl', qty: 1, unitPrice: 300, detail: 'Glase' },
    ], 'moncash'),
    o('K-037', 'done', 40, 'sou_plas', 'MARC', 'D-15', [
      { name: 'Griyo ak bannann peze', qty: 1, unitPrice: 850, detail: '' },
      { name: 'Dlo', qty: 1, unitPrice: 100, detail: '' },
    ], 'natcash'),
  ];
}
