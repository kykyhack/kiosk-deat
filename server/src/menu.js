// Meni chak restoran: kategori, pwodui, foto. Machann nan ak Super Admin ka modifye l.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { q, one, id } from './db.js';
import { need } from './auth.js';

const now = () => Date.now();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const bad = (res, status, error) => res.status(status).json({ error });
const str = (v, max) => String(v ?? '').trim().slice(0, max);

export const fmtCategory = (c) => ({ id: c.id, name: c.name, sort: c.sort, imageUrl: c.image_url || null });
export const fmtItem = (i) => ({
  id: i.id, categoryId: i.category_id, name: i.name, description: i.description, price: i.price, imageUrl: i.image_url,
  options: (typeof i.options === 'string' ? JSON.parse(i.options) : i.options) || [],
  available: !!i.available, visibleKiosk: !!i.visible_kiosk, visibleApp: !!i.visible_app, sort: i.sort,
});

// Akonpayman yo: [{ id, label, required, choices: [{ id, label, priceDelta }] }]
function cleanOptions(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 8).map((o) => ({
    id: str(o.id, 40) || crypto.randomBytes(4).toString('hex'),
    label: str(o.label, 60) || 'Chwa',
    required: o.required !== false,
    choices: (Array.isArray(o.choices) ? o.choices : []).slice(0, 15).map((c) => ({
      id: str(c.id, 40) || crypto.randomBytes(4).toString('hex'),
      label: str(c.label, 60),
      priceDelta: Math.max(0, Math.round(Number(c.priceDelta) || 0)),
    })).filter((c) => c.label),
  })).filter((o) => o.choices.length);
}

export async function loadMenu(restaurantId, kioskOnly = false) {
  const cats = await q('SELECT * FROM menu_categories WHERE restaurant_id = ? ORDER BY sort, name', [restaurantId]);
  const items = await q(`SELECT * FROM menu_items WHERE restaurant_id = ? ${kioskOnly ? 'AND visible_kiosk = 1' : ''} ORDER BY sort, created_at`, [restaurantId]);
  return { categories: cats.map(fmtCategory), items: items.map(fmtItem) };
}

export async function menuVersion(restaurantId) {
  const a = await one('SELECT COALESCE(MAX(updated_at),0) AS v, COUNT(*) AS n FROM menu_items WHERE restaurant_id = ?', [restaurantId]);
  const b = await one('SELECT COALESCE(MAX(updated_at),0) AS v, COUNT(*) AS n FROM menu_categories WHERE restaurant_id = ?', [restaurantId]);
  return `${a.v}-${a.n}-${b.v}-${b.n}`;
}

export function menuRoutes(cfg) {
  const r = express.Router();
  const uploads = path.resolve(cfg.UPLOAD_DIR || 'uploads');
  fs.mkdirSync(uploads, { recursive: true });

  // Kiyès restoran: machann → pa l; super admin → ?restaurantId=
  const rid = (req) => (req.auth.role === 'merchant' ? req.merchant.restaurant_id : String(req.query.restaurantId || req.body?.restaurantId || ''));
  const editors = need('merchant', 'super');

  r.get('/kiosk/menu', need('kiosk'), wrap(async (req, res) => {
    res.json(await loadMenu(req.kiosk.restaurant_id, true));
  }));

  r.get('/menu', editors, wrap(async (req, res) => {
    const restaurantId = rid(req);
    if (!restaurantId) return bad(res, 400, 'Chwazi yon restoran.');
    res.json(await loadMenu(restaurantId));
  }));

  r.post('/menu/categories', editors, wrap(async (req, res) => {
    const restaurantId = rid(req);
    const name = str(req.body.name, 80);
    if (!restaurantId || !name) return bad(res, 400, 'Non kategori a obligatwa.');
    const sort = (await one('SELECT COALESCE(MAX(sort),0)+1 AS s FROM menu_categories WHERE restaurant_id = ?', [restaurantId])).s;
    const row = { id: id('cat'), restaurant_id: restaurantId, name, sort, image_url: req.body.imageUrl ? str(req.body.imageUrl, 300) : null, updated_at: now() };
    await q('INSERT INTO menu_categories SET ?', [row]);
    res.json({ category: fmtCategory(row) });
  }));

  r.patch('/menu/categories/:id', editors, wrap(async (req, res) => {
    const set = { updated_at: now() };
    if (req.body.name !== undefined) set.name = str(req.body.name, 80);
    if (req.body.sort !== undefined) set.sort = parseInt(req.body.sort, 10) || 0;
    if (req.body.imageUrl !== undefined) set.image_url = req.body.imageUrl ? str(req.body.imageUrl, 300) : null;
    await q('UPDATE menu_categories SET ? WHERE id = ? AND restaurant_id = ?', [set, req.params.id, rid(req)]);
    res.json({ ok: true });
  }));

  r.delete('/menu/categories/:id', editors, wrap(async (req, res) => {
    const n = (await one('SELECT COUNT(*) AS n FROM menu_items WHERE category_id = ? AND restaurant_id = ?', [req.params.id, rid(req)])).n;
    if (n > 0) return bad(res, 409, 'Kategori sa a gen pwodui ladan l. Deplase oswa efase yo anvan.');
    await q('DELETE FROM menu_categories WHERE id = ? AND restaurant_id = ?', [req.params.id, rid(req)]);
    res.json({ ok: true });
  }));

  function itemFields(b) {
    const set = {};
    if (b.name !== undefined) set.name = str(b.name, 120);
    if (b.description !== undefined) set.description = str(b.description, 500);
    if (b.price !== undefined) set.price = Math.max(0, Math.round(Number(b.price) || 0));
    if (b.categoryId !== undefined) set.category_id = b.categoryId || null;
    if (b.imageUrl !== undefined) set.image_url = b.imageUrl ? str(b.imageUrl, 300) : null;
    if (b.options !== undefined) set.options = JSON.stringify(cleanOptions(b.options));
    if (b.available !== undefined) set.available = b.available ? 1 : 0;
    if (b.visibleKiosk !== undefined) set.visible_kiosk = b.visibleKiosk ? 1 : 0;
    if (b.visibleApp !== undefined) set.visible_app = b.visibleApp ? 1 : 0;
    return set;
  }

  r.post('/menu/items', editors, wrap(async (req, res) => {
    const restaurantId = rid(req);
    const set = itemFields(req.body);
    if (!restaurantId || !set.name || !set.price) return bad(res, 400, 'Non ak pri pwodui a obligatwa.');
    const row = { id: id('item'), restaurant_id: restaurantId, description: '', options: '[]', available: 1, visible_kiosk: 1, visible_app: 1, sort: 0, ...set, created_at: now(), updated_at: now() };
    await q('INSERT INTO menu_items SET ?', [row]);
    res.json({ item: fmtItem(row) });
  }));

  r.patch('/menu/items/:id', editors, wrap(async (req, res) => {
    const set = { ...itemFields(req.body), updated_at: now() };
    if (set.name === '') return bad(res, 400, 'Non pwodui a obligatwa.');
    await q('UPDATE menu_items SET ? WHERE id = ? AND restaurant_id = ?', [set, req.params.id, rid(req)]);
    const row = await one('SELECT * FROM menu_items WHERE id = ?', [req.params.id]);
    res.json({ item: row ? fmtItem(row) : null });
  }));

  r.delete('/menu/items/:id', editors, wrap(async (req, res) => {
    await q('DELETE FROM menu_items WHERE id = ? AND restaurant_id = ?', [req.params.id, rid(req)]);
    res.json({ ok: true });
  }));

  // Foto: tablèt la redimansyone l (max 900px, webp/jpeg) epi voye l an base64.
  r.post('/menu/upload', editors, express.json({ limit: '3mb' }), wrap(async (req, res) => {
    const m = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body.dataUrl || ''));
    if (!m) return bad(res, 400, 'Foto a pa valid (webp, jpeg oswa png).');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 2 * 1024 * 1024) return bad(res, 413, 'Foto a twò gwo (max 2 MB).');
    const name = `${Date.now().toString(36)}${crypto.randomBytes(6).toString('hex')}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
    fs.writeFileSync(path.join(uploads, name), buf);
    res.json({ url: `/uploads/${name}` });
  }));

  return { router: r, uploads };
}
