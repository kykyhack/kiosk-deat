// API kiosk D-eat. Demare: `npm start` (li li .env la).
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connect } from './db.js';
import { initAuth } from './auth.js';
import routes from './routes.js';
import { menuRoutes } from './menu.js';
import { walletRoutes } from './wallet.js';
import path from 'node:path';

const cfg = process.env;
initAuth(cfg.JWT_SECRET);

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
const origins = (cfg.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: (origin, cb) => cb(null, !origin || origins.includes(origin)), allowedHeaders: ['Content-Type', 'Authorization', 'X-Customer-Token'] }));
const jsonSmall = express.json({ limit: '200kb' });
app.use((req, res, next) => (req.path === '/api/menu/upload' ? next() : jsonSmall(req, res, next)));
const menu = menuRoutes(cfg);
app.use('/api', menu.router);
app.use('/uploads', helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }), express.static(menu.uploads, { maxAge: '30d', fallthrough: false }));

app.use('/api', walletRoutes(cfg));
app.use('/api', routes(cfg));
app.use('/api', (req, res) => res.status(404).json({ error: 'Pa jwenn.' }));

// Sit yo: chak sou-domèn resevwa pwòp sit pa l (STATIC_ROOT/<sit>), API a sou /api pou tout.
// SITE_HOSTS=kiosk.deatsfood.com=kiosk,admkiosk.deatsfood.com=admkiosk,kiosmerchant.deatsfood.com=kiosmerchant
if (cfg.STATIC_ROOT) {
  const root = path.resolve(cfg.STATIC_ROOT);
  const hosts = Object.fromEntries((cfg.SITE_HOSTS || '').split(',').map((p) => p.trim().split('=')).filter((p) => p.length === 2));
  const fallback = cfg.DEFAULT_SITE || 'admkiosk';
  const statics = {};
  const siteFor = (req) => hosts[(req.hostname || '').toLowerCase()] || fallback;
  app.use(helmet.contentSecurityPolicy({ useDefaults: true, directives: { 'img-src': ["'self'", 'data:', 'blob:'], 'connect-src': ["'self'"], 'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], 'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'], 'upgrade-insecure-requests': [] } }));
  app.use((req, res, next) => {
    const site = siteFor(req);
    statics[site] = statics[site] || express.static(path.join(root, site), { maxAge: '1h', index: 'index.html' });
    statics[site](req, res, next);
  });
  app.get(/.*/, (req, res) => res.sendFile(path.join(root, siteFor(req), 'index.html')));
}
app.use((req, res) => res.status(404).json({ error: 'Pa jwenn.' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.status === 404 ? 'Pa jwenn.' : 'Demann lan pa valid.' });
  console.error(err);
  return res.status(500).json({ error: 'Gen yon pwoblèm sou sèvè a.' });
});

const port = Number(cfg.PORT || 3000);
connect(cfg)
  .then(() => app.listen(port, () => console.log(`API kiosk D-eat ap koute sou pò ${port}`)))
  .catch((e) => { console.error('Pa ka konekte ak MySQL:', e.message); process.exit(1); });
