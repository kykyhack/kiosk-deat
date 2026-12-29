# API Kiosk D-eat (Node + MySQL)

Backend pou 3 sit yo:

| Sit | Pou kiyès | Sa l fè |
|---|---|---|
| `kiosk.deatsfood.com` | Kliyan (tablèt nan restoran an) | Meni, kòmand, peman, kont kliyan ak pwen |
| `admkiosk.deatsfood.com` | Ekip D-eat (Super Admin) | Kreye restoran, kiosk, kont machann; wè tout bagay. **API a mache sou menm sou-domèn sa a** (`/api`) |
| `kiosmerchant.deatsfood.com` | Machann | Kòmann an dirèk, kach, meni, poz kiosk |

## Login yo

- **Super Admin**: imèl + modpas (premye kont lan soti nan `.env`: `ADMIN_EMAIL`, `ADMIN_PASSWORD`).
- **Machann**: telefòn + PIN 4 chif. Se Super Admin nan ki kreye kont lan epi ki bay PIN lan (li parèt yon sèl fwa).
- **Kiosk (tablèt)**: kòd 6 chif Super Admin nan bay lè l kreye kiosk la. Yon nouvo kòd dekonekte ansyen tablèt la.
- **Kliyan**: telefòn + kòd SMS 6 chif (Twilio). Kont lan kreye otomatikman premye fwa a.

Sekirite: modpas ak PIN chifre ak bcrypt, jeton JWT ki ekspire (8è super admin, 12è machann), kont machann bloke 15 min apre 5 move PIN, limit kantite esè sou tout login yo, CORS sèlman pou 3 sit yo.

## Mete l sou Hostinger

### 1. Baz done
hPanel → **Databases → MySQL Databases** → kreye yon baz done (egz. `u123_deatkiosk`) ak yon itilizatè. Kenbe non, itilizatè ak modpas la.

### 2. Aplikasyon Node (API + Super Admin)
hPanel → **Websites → Add website → Node.js app** (plan Business oswa Cloud), domèn: `admkiosk.deatsfood.com`.
- Voye dosye `server/` la (san `node_modules`, san `.env`).
- Mete dosye `sites/admkiosk` la anndan l, egz. `server/public/`.
- Kreye `.env` a apati `.env.example`:
  - `DB_*` = enfòmasyon baz done a
  - `JWT_SECRET` = yon chèn o aza 64 karaktè
  - `ADMIN_EMAIL` / `ADMIN_PASSWORD` = premye kont super admin
  - `STATIC_DIR=public`
  - `SMS_PROVIDER=twilio` + kle Twilio yo (oswa `dev` pou tès)
  - `DEMO_PAYMENTS=0` lè MonCash/NatCash konekte
- Kòmand demaraj: `npm install` epi `npm start` (fichye antre: `src/index.js`).
- Tcheke: `https://admkiosk.deatsfood.com/api/health` dwe reponn `{"ok":true}`.

### 3. Sit kliyan ak sit machann (estatik)
Sou òdinatè a (oswa nan sesyon sa a):
```
VITE_API_URL=https://admkiosk.deatsfood.com/api npm run build:sites
```
- hPanel → kreye sou-domèn `kiosk.deatsfood.com` → voye kontni `sites/kiosk/` nan `public_html` li.
- hPanel → kreye sou-domèn `kiosmerchant.deatsfood.com` → voye kontni `sites/kiosmerchant/`.
- Aktive SSL (gratis) sou chak sou-domèn.

Okenn lòt sit deatsfood.com pa touche: chak sou-domèn gen pwòp dosye l.

## Tès
```
npm start            # API a sou pò PORT
node test/smoke.js   # tès tout chemen yo (API=http://localhost:3000/api)
```

## Sa ki rete pou konekte
- **MonCash / NatCash**: `POST /api/kiosk/payments` gen yon `TODO` pou rele API yo, ak yon webhook ki mete peman an `paid`.
- **Meni**: pou kounye a meni an se meni egzanp lan; machann nan ka kache/fini plat yo (sere nan MySQL). Pwochen etap: li meni restoran an nan baz done D-eat la.

## MonCash (Bazik)

1. Nan tablo Bazik la (bazik.io), pran **User ID** ak **Secret Key** ou yo.
2. Sou sèvè a: `cd /opt/deat-kiosk/deploy && sh set-bazik.sh`. Kole kle yo lè li mande yo (Secret Key a pap parèt sou ekran an).
3. Nan Bazik, mete webhook la sou `https://kiosk.deatsfood.com/api/webhooks/bazik`.

Kiosk la montre yon vrè QR (lyen paj peman MonCash la). Si kliyan an tape nimewo l, nou voye lyen an pa SMS (sa mande `SMS_PROVIDER=twilio`), epi QR la rete sou ekran an tou.
Sèvè a toujou re-verifye chak peman dirèkteman nan API Bazik la (`GET /order/{id}`), e montan an dwe egal total kòmand lan. Yon peman MonCash pa janm ka konfime ak bouton demo a.
