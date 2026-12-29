// API kiosk D-eat. Demare: `npm start` (li li .env la).
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connect } from './db.js';
import { initAuth } from './auth.js';
import routes from './routes.js';
import path from 'node:path';

const cfg = process.env;
initAuth(cfg.JWT_SECRET);

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
const origins = (cfg.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: (origin, cb) => cb(null, !origin || origins.includes(origin)), allowedHeaders: ['Content-Type', 'Authorization', 'X-Customer-Token'] }));
app.use(express.json({ limit: '200kb' }));

app.use('/api', routes(cfg));
app.use('/api', (req, res) => res.status(404).json({ error: 'Pa jwenn.' }));

// Opsyonèl: sèvè a ka sèvi yon sit tou (egz. Super Admin sou admkiosk.deatsfood.com).
if (cfg.STATIC_DIR) {
  const dir = path.resolve(cfg.STATIC_DIR);
  app.use(helmet.contentSecurityPolicy({ useDefaults: true, directives: { 'img-src': ["'self'", 'data:', 'blob:'], 'connect-src': ["'self'"], 'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], 'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'] } }));
  app.use(express.static(dir, { maxAge: '1h', index: 'index.html' }));
  app.get('*', (req, res) => res.sendFile(path.join(dir, 'index.html')));
}
app.use((req, res) => res.status(404).json({ error: 'Pa jwenn.' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Gen yon pwoblèm sou sèvè a.' });
});

const port = Number(cfg.PORT || 3000);
connect(cfg)
  .then(() => app.listen(port, () => console.log(`API kiosk D-eat ap koute sou pò ${port}`)))
  .catch((e) => { console.error('Pa ka konekte ak MySQL:', e.message); process.exit(1); });
