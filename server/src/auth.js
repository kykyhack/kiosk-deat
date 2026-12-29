// Jeton JWT pou chak kalite itilizatè: super, merchant, kiosk, customer.
import jwt from 'jsonwebtoken';
import { one } from './db.js';

let SECRET = null;
export function initAuth(secret) {
  if (!secret || secret.length < 32) throw new Error('JWT_SECRET dwe gen omwen 32 karaktè nan .env');
  SECRET = secret;
}

const TTL = { super: '8h', merchant: '12h', kiosk: '365d', customer: '2h' };

export function sign(role, payload) {
  return jwt.sign({ ...payload, role }, SECRET, { expiresIn: TTL[role] });
}

function read(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return null;
  try { return jwt.verify(token, SECRET); } catch { return null; }
}

/** Middleware: egzije yon jeton ak youn nan wòl yo. */
export function need(...roles) {
  return async (req, res, next) => {
    const t = read(req);
    if (!t || !roles.includes(t.role)) return res.status(401).json({ error: 'Ou dwe konekte.' });
    try {
      if (t.role === 'kiosk') {
        const k = await one('SELECT id, restaurant_id, status, token_version FROM kiosks WHERE id = ?', [t.sub]);
        if (!k || k.token_version !== t.tv) return res.status(401).json({ error: 'Kiosk sa a pa konekte ankò.', code: 'UNPAIRED' });
        req.kiosk = k;
      }
      if (t.role === 'merchant') {
        const m = await one('SELECT m.id, m.restaurant_id, m.role, m.active, r.active AS r_active FROM merchants m JOIN restaurants r ON r.id = m.restaurant_id WHERE m.id = ?', [t.sub]);
        if (!m || !m.active || !m.r_active) return res.status(401).json({ error: 'Kont lan pa aktif.' });
        req.merchant = m;
      }
      req.auth = t;
      return next();
    } catch (e) { return next(e); }
  };
}

/** Jeton kliyan an opsyonèl (kiosk la voye l nan header X-Customer-Token). */
export function readCustomer(req) {
  const token = req.headers['x-customer-token'];
  if (!token) return null;
  try { const t = jwt.verify(token, SECRET); return t.role === 'customer' ? t : null; } catch { return null; }
}
