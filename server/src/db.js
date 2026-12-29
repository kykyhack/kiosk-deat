// Koneksyon MySQL ak kreyasyon tab yo (migrasyon otomatik lè sèvè a demare).
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

export let pool;
export const setup = { code: null }; // kòd premye konfigirasyon (nan memwa sèlman)

export function id(prefix) {
  return `${prefix}_${Date.now().toString(36)}${crypto.randomBytes(4).toString('hex')}`;
}

export async function q(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}
export async function one(sql, params = []) {
  const rows = await q(sql, params);
  return rows[0] || null;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS admins (
    id VARCHAR(40) PRIMARY KEY,
    email VARCHAR(190) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    created_at BIGINT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS restaurants (
    id VARCHAR(40) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    zone VARCHAR(160) NOT NULL DEFAULT '',
    phone VARCHAR(20) NOT NULL DEFAULT '',
    active TINYINT(1) NOT NULL DEFAULT 1,
    order_seq INT NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS kiosks (
    id VARCHAR(40) PRIMARY KEY,
    ref VARCHAR(20) NOT NULL UNIQUE,
    restaurant_id VARCHAR(40) NOT NULL,
    label VARCHAR(80) NOT NULL,
    place VARCHAR(120) NOT NULL DEFAULT '',
    code CHAR(6) NOT NULL UNIQUE,
    status ENUM('pending','active','disabled') NOT NULL DEFAULT 'pending',
    paused TINYINT(1) NOT NULL DEFAULT 0,
    version VARCHAR(20) NOT NULL DEFAULT '1.0.4',
    token_version INT NOT NULL DEFAULT 1,
    last_seen BIGINT NULL,
    created_at BIGINT NOT NULL,
    INDEX (restaurant_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS merchants (
    id VARCHAR(40) PRIMARY KEY,
    restaurant_id VARCHAR(40) NOT NULL,
    name VARCHAR(120) NOT NULL,
    phone VARCHAR(20) NOT NULL UNIQUE,
    pin_hash VARCHAR(100) NOT NULL,
    role ENUM('owner','cashier') NOT NULL DEFAULT 'owner',
    active TINYINT(1) NOT NULL DEFAULT 1,
    failed_attempts INT NOT NULL DEFAULT 0,
    locked_until BIGINT NULL,
    created_at BIGINT NOT NULL,
    INDEX (restaurant_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS customers (
    id VARCHAR(40) PRIMARY KEY,
    name VARCHAR(60) NOT NULL,
    phone VARCHAR(20) NOT NULL UNIQUE,
    points INT NOT NULL DEFAULT 0,
    orders_count INT NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS otps (
    phone VARCHAR(20) PRIMARY KEY,
    code_hash VARCHAR(100) NOT NULL,
    expires_at BIGINT NOT NULL,
    attempts INT NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS payments (
    id VARCHAR(40) PRIMARY KEY,
    kiosk_id VARCHAR(40) NOT NULL,
    restaurant_id VARCHAR(40) NOT NULL,
    amount INT NOT NULL,
    method VARCHAR(20) NOT NULL,
    mode VARCHAR(20) NOT NULL DEFAULT 'qr',
    status ENUM('pending','paid','failed','cancelled') NOT NULL DEFAULT 'pending',
    provider_ref VARCHAR(120) NULL,
    order_id VARCHAR(40) NULL,
    created_at BIGINT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(40) PRIMARY KEY,
    restaurant_id VARCHAR(40) NOT NULL,
    kiosk_id VARCHAR(40) NULL,
    number VARCHAR(12) NOT NULL,
    status ENUM('unpaid','new','preparing','ready','done','cancelled') NOT NULL,
    type VARCHAR(20) NOT NULL,
    table_label VARCHAR(10) NULL,
    customer_name VARCHAR(60) NOT NULL,
    customer_id VARCHAR(40) NULL,
    items JSON NOT NULL,
    total INT NOT NULL,
    payment_method VARCHAR(20) NOT NULL,
    payment_mode VARCHAR(20) NULL,
    payment_id VARCHAR(40) NULL,
    points_credited TINYINT(1) NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    INDEX (restaurant_id, created_at),
    INDEX (kiosk_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS menu_categories (
    id VARCHAR(40) PRIMARY KEY,
    restaurant_id VARCHAR(40) NOT NULL,
    name VARCHAR(80) NOT NULL,
    sort INT NOT NULL DEFAULT 0,
    updated_at BIGINT NOT NULL,
    INDEX (restaurant_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS menu_items (
    id VARCHAR(40) PRIMARY KEY,
    restaurant_id VARCHAR(40) NOT NULL,
    category_id VARCHAR(40) NULL,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(500) NOT NULL DEFAULT '',
    price INT NOT NULL,
    image_url VARCHAR(300) NULL,
    options JSON NULL,
    available TINYINT(1) NOT NULL DEFAULT 1,
    visible_kiosk TINYINT(1) NOT NULL DEFAULT 1,
    visible_app TINYINT(1) NOT NULL DEFAULT 1,
    sort INT NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    INDEX (restaurant_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS menu_overrides (
    restaurant_id VARCHAR(40) NOT NULL,
    item_id VARCHAR(60) NOT NULL,
    available TINYINT(1) NULL,
    visible_kiosk TINYINT(1) NULL,
    visible_app TINYINT(1) NULL,
    PRIMARY KEY (restaurant_id, item_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

// Kolòn ki ajoute apre premye vèsyon an (MariaDB: ADD COLUMN IF NOT EXISTS).
const MIGRATIONS = [
  'ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS commission_pct DECIMAL(5,2) NOT NULL DEFAULT 0',
  'ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS fees JSON NULL',
  'ALTER TABLE orders ADD COLUMN IF NOT EXISTS commission_pct DECIMAL(5,2) NOT NULL DEFAULT 0',
  'ALTER TABLE orders ADD COLUMN IF NOT EXISTS commission_amount INT NOT NULL DEFAULT 0',
  'ALTER TABLE orders ADD COLUMN IF NOT EXISTS fee_pct DECIMAL(5,2) NOT NULL DEFAULT 0',
  'ALTER TABLE orders ADD COLUMN IF NOT EXISTS fee_amount INT NOT NULL DEFAULT 0',
  'ALTER TABLE orders ADD COLUMN IF NOT EXISTS net_amount INT NOT NULL DEFAULT 0',
];

export async function connect(cfg) {
  pool = mysql.createPool({
    host: cfg.DB_HOST,
    port: Number(cfg.DB_PORT || 3306),
    user: cfg.DB_USER,
    password: cfg.DB_PASSWORD,
    database: cfg.DB_NAME,
    connectionLimit: 8,
    charset: 'utf8mb4',
  });
  for (const sql of SCHEMA) await pool.query(sql);
  for (const sql of MIGRATIONS) await pool.query(sql);
  await seedAdmin(cfg);
}

// Premye super admin an soti nan .env (ADMIN_EMAIL / ADMIN_PASSWORD) si pa gen okenn ankò.
async function seedAdmin(cfg) {
  const row = await one('SELECT COUNT(*) AS n FROM admins');
  if (row.n > 0) return;
  if (!cfg.ADMIN_EMAIL || !cfg.ADMIN_PASSWORD) {
    setup.code = crypto.randomBytes(4).toString('hex').toUpperCase();
    console.log(`[setup] Pa gen super admin ankò. Kòd konfigirasyon: ${setup.code} (louvri sit Super Admin nan pou kreye kont lan)`);
    return;
  }
  const hash = await bcrypt.hash(cfg.ADMIN_PASSWORD, 12);
  await q('INSERT INTO admins (id, email, name, password_hash, created_at) VALUES (?,?,?,?,?)',
    [id('adm'), cfg.ADMIN_EMAIL.toLowerCase().trim(), cfg.ADMIN_NAME || 'Super Admin', hash, Date.now()]);
  console.log(`[setup] Super admin kreye: ${cfg.ADMIN_EMAIL}`);
}
