// Bati 3 sit separe pou Hostinger:
//   sites/kiosk          → kiosk.deatsfood.com        (kliyan)
//   sites/admkiosk       → admkiosk.deatsfood.com     (super admin)
//   sites/kiosmerchant   → kiosmerchant.deatsfood.com (machann)
// Itilizasyon: VITE_API_URL=https://admkiosk.deatsfood.com/api node scripts/build-sites.mjs
import { execSync } from 'node:child_process';
import { cpSync, rmSync, renameSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';

if (!process.env.VITE_API_URL) { console.error('Mete VITE_API_URL (adrès API a) anvan ou bati sit yo.'); process.exit(1); }
const env = {
  VITE_KIOSK_URL: 'https://kiosk.deatsfood.com/',
  VITE_MERCHANT_URL: 'https://kiosmerchant.deatsfood.com/',
  ...process.env,
};
execSync('npx vite build', { stdio: 'inherit', env });

const sites = { kiosk: 'index.html', admkiosk: 'superadmin.html', kiosmerchant: 'machann.html' };
rmSync('sites', { recursive: true, force: true });
mkdirSync('sites');
for (const [name, page] of Object.entries(sites)) {
  const dir = `sites/${name}`;
  cpSync('dist', dir, { recursive: true });
  for (const p of ['index.html', 'superadmin.html', 'machann.html', 'v2.html']) {
    if (p !== page && existsSync(`${dir}/${p}`)) rmSync(`${dir}/${p}`);
  }
  if (page !== 'index.html') renameSync(`${dir}/${page}`, `${dir}/index.html`);
  // Apache (Hostinger): HTTPS obligatwa, pa gen lis dosye, cache pou fichye yo.
  writeFileSync(`${dir}/.htaccess`, [
    'Options -Indexes',
    'RewriteEngine On',
    'RewriteCond %{HTTPS} off',
    'RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]',
    '<IfModule mod_headers.c>',
    '  Header set X-Content-Type-Options "nosniff"',
    '  Header set Referrer-Policy "strict-origin-when-cross-origin"',
    '  <FilesMatch "\\.(js|css|webp|png|jpg|woff2)$">',
    '    Header set Cache-Control "public, max-age=31536000, immutable"',
    '  </FilesMatch>',
    '</IfModule>',
    '',
  ].join('\n'));
  console.log(`✓ ${dir}`);
}
