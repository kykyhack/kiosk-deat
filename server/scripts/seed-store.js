// Kreye yon store tès konplè: restoran + meni ak foto + kiosk + kont machann.
// Itilizasyon (sou sèvè a): docker exec deat-kiosk node scripts/seed-store.js "Peyanm"
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { connect, q, one, id, pool } from '../src/db.js';

const name = process.argv[2] || 'Peyanm';
const emptyMenu = process.argv.includes('--empty'); // vrè biznis: pa mete meni demo, machann nan ap ajoute pwodui pa l yo
const cfg = process.env;
await connect(cfg);
const now = Date.now();
const uploads = path.resolve(cfg.UPLOAD_DIR || 'uploads');
fs.mkdirSync(uploads, { recursive: true });
const seedDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../seed');
const photo = (file) => {
  const src = path.join(seedDir, file);
  if (!fs.existsSync(src)) return null;
  const dest = `seed-${crypto.randomBytes(5).toString('hex')}${path.extname(file)}`;
  fs.copyFileSync(src, path.join(uploads, dest));
  return `/uploads/${dest}`;
};

let rest = await one('SELECT * FROM restaurants WHERE name = ?', [name]);
if (!rest) {
  rest = { id: id('resto'), name, zone: 'Pòtoprens', phone: '', active: 1, order_seq: 0, created_at: now, commission_pct: 10,
    fees: JSON.stringify({ moncash: 0, natcash: 0, card: 0, cash: 0 }), collectors: JSON.stringify({ cash: 'merchant', moncash: 'deat', natcash: 'deat', card: 'deat' }), restrict_direct: 1, min_withdrawal: 500 };
  await q('INSERT INTO restaurants SET ?', [rest]);
  console.log(`✓ Restoran "${name}" kreye (komisyon 10%)`);
} else console.log(`• Restoran "${name}" te deja la`);

const count = (await one('SELECT COUNT(*) AS n FROM menu_items WHERE restaurant_id = ?', [rest.id])).n;
if (!count && emptyMenu) console.log('• Meni vid: machann nan ap ajoute pwodui li yo nan espas machann nan');
if (!count && !emptyMenu) {
  const cats = {};
  for (const [i, c] of ['Plat prensipal', 'Akonpayman', 'Bwason', 'Desè'].entries()) {
    const row = { id: id('cat'), restaurant_id: rest.id, name: c, sort: i, updated_at: now };
    await q('INSERT INTO menu_categories SET ?', [row]); cats[c] = row.id;
  }
  const side = [{ id: 'side', label: 'Akonpayman', required: true, choices: [{ id: 'bannann', label: 'Bannann peze', priceDelta: 0 }, { id: 'diri-pwa', label: 'Diri ak pwa', priceDelta: 100 }, { id: 'frit', label: 'Frit lamveritab', priceDelta: 150 }] }];
  const ice = [{ id: 'ice', label: 'Glas', required: true, choices: [{ id: 'glase', label: 'Glase', priceDelta: 0 }, { id: 'san-glas', label: 'San glas', priceDelta: 0 }] }];
  const items = [
    ['Griyo ak bannann peze', 'Vyann kochon marinen epi fri, bannann peze, pikliz ak sòs ti malis.', 850, 'Plat prensipal', 'griyo.jpg', side],
    ['Tasso kabrit', 'Kabrit fri, diri blan, sòs ti malis.', 950, 'Plat prensipal', 'tasso.jpg', side],
    ['Poul nan sòs', 'Poul kreyòl, diri kole, salad.', 700, 'Plat prensipal', 'poul.jpg', side],
    ['Diri djon djon', 'Ak pwa frans ak kribich.', 650, 'Plat prensipal', 'djondjon.jpg', []],
    ['Pwason gwo sèl', 'Pwason antye, bannann fri.', 1100, 'Plat prensipal', 'pwason.jpg', side],
    ['Legim ak diri blan', 'Legim kreyòl ak vyann bèf.', 600, 'Plat prensipal', 'legim.jpg', []],
    ['Bannann peze', 'Pòsyon bannann peze.', 200, 'Akonpayman', 'bannann.webp', []],
    ['Diri ak pwa', 'Diri kole ak pwa wouj.', 250, 'Akonpayman', 'diri-pwa.webp', []],
    ['Ji grenadya', 'Grenadya fre.', 300, 'Bwason', 'grenadya.webp', ice],
    ['Ji kowosòl', 'Kowosòl, lèt, sik.', 300, 'Bwason', 'kowosol.webp', ice],
    ['Dlo', 'Dlo trete 500 ml.', 100, 'Bwason', 'dlo.webp', []],
    ['Labouyi bannann', 'Bannann, lèt, kannèl.', 250, 'Desè', 'labouyi.webp', []],
  ];
  for (const [i, [n, d, p, c, img, opts]] of items.entries()) {
    await q('INSERT INTO menu_items SET ?', [{ id: id('item'), restaurant_id: rest.id, category_id: cats[c], name: n, description: d, price: p, image_url: photo(img), options: JSON.stringify(opts), available: 1, visible_kiosk: 1, visible_app: 1, sort: i, created_at: now, updated_at: now }]);
  }
  console.log(`✓ Meni: ${items.length} pwodui ak foto`);
}

// Foto kategori: si yon kategori pa gen foto, pran foto premye pwodui ki ladan l
const bare = await q('SELECT c.id, (SELECT i.image_url FROM menu_items i WHERE i.category_id = c.id AND i.image_url IS NOT NULL ORDER BY i.sort LIMIT 1) AS img FROM menu_categories c WHERE c.restaurant_id = ? AND (c.image_url IS NULL OR c.image_url = "")', [rest.id]);
let nCat = 0;
for (const c of bare) if (c.img) { await q('UPDATE menu_categories SET image_url = ?, updated_at = ? WHERE id = ?', [c.img, Date.now(), c.id]); nCat++; }
if (nCat) console.log(`✓ Foto kategori: ${nCat}`);

let kiosk = await one('SELECT * FROM kiosks WHERE restaurant_id = ? ORDER BY created_at LIMIT 1', [rest.id]);
if (!kiosk) {
  let code; do { code = String(crypto.randomInt(100000, 1000000)); } while (await one('SELECT id FROM kiosks WHERE code = ?', [code]));
  const n = (await one('SELECT COUNT(*) AS n FROM kiosks')).n + 1;
  kiosk = { id: id('kiosk'), ref: `DE-KS-${String(n).padStart(3, '0')}-${crypto.randomBytes(1).toString('hex')}`, restaurant_id: rest.id, label: 'Kiosk 01', place: 'Antre prensipal', code, status: 'pending', paused: 0, version: '1.0.4', token_version: 1, last_seen: null, created_at: now };
  await q('INSERT INTO kiosks SET ?', [kiosk]);
}
console.log(`✓ Kiosk: ${kiosk.label} · kòd koneksyon ${kiosk.code}`);

let m = await one('SELECT * FROM merchants WHERE restaurant_id = ? ORDER BY created_at LIMIT 1', [rest.id]);
const pin = String(crypto.randomInt(1000, 10000));
if (!m) {
  let phone = '37000001'; while (await one('SELECT id FROM merchants WHERE phone = ?', [phone])) phone = String(Number(phone) + 1);
  m = { id: id('m'), restaurant_id: rest.id, name: `Machann ${name}`, phone, pin_hash: await bcrypt.hash(pin, 10), role: 'owner', active: 1, failed_attempts: 0, locked_until: null, created_at: now };
  await q('INSERT INTO merchants SET ?', [m]);
  console.log(`✓ Machann: telefòn ${m.phone} · PIN ${pin}`);
} else if (process.argv.includes('--reset-pin')) {
  await q('UPDATE merchants SET pin_hash = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?', [await bcrypt.hash(pin, 10), m.id]);
  console.log(`✓ Machann: telefòn ${m.phone} · nouvo PIN ${pin}`);
} else console.log(`• Machann: telefòn ${m.phone} (PIN pa chanje; mete --reset-pin pou chanje l)`);
await pool.end();
