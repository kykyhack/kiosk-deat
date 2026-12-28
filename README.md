# Kiosk D-eat

Aplikasyon web (PWA) pou kiosk kòmand D-eat nan restoran yo. Ekran orizontal (fèt pou 1280×800, li adapte l ak lòt gwosè).

Vèsyon sa a mache ak **done egzanp** epi **peman similasyon** (mòd demo). Li poko konekte ak backend D-eat.

## Vwayaj kliyan an

1. Akèy: lang (Kreyòl, Français, English), "Sou plas" oswa "Pou pote ale"
2. Meni: kategori, plat, panye toujou vizib adwat
3. Detay plat: opsyon, nòt pou kizin nan, kantite
4. Panye: chanje kantite, total
5. Non ak tab: non kliyan an + nimewo tab (D-01 rive D-50) sou klavye nimerik. Pou pote ale: sèlman non an
6. Peman: MonCash / NatCash (QR oswa nimewo) oswa kat debi
7. Konfimasyon: nimewo kòmand, non, tab, SMS opsyonèl, retounen nan akèy apre 20 segonn

Si pa gen moun ki manyen ekran an pandan 90 segonn, kiosk la mande "Ou la toujou?" epi li rekòmanse apre 15 segonn.

## Lanse l sou òdinatè w

```bash
npm install
npm run dev      # devlopman
npm run build    # kreye dosye dist/
```

## Monte l sou Hostinger san touche lòt sit yo

Sit la itilize chemen relatif (`base: './'`), kidonk li mache nan nenpòt dosye.

1. Nan hPanel, kreye yon **sou-domèn** (pa egzanp `kiosk.deatsfood.com`). Hostinger ap kreye yon dosye pa l pou li.
2. Louvri **File Manager**, antre nan dosye sou-domèn nan sèlman.
3. Monte **sa ki anndan** `dist/` (index.html, assets/, manifest.webmanifest, icon.svg) nan dosye sa a.
4. Pa efase ni ranplase anyen nan `public_html` prensipal la ni nan dosye lòt sit yo.

## Konekte ak D-eat pita

Tout koneksyon ak backend la pase nan yon sèl fichye: `src/services/connector.js`.
Chak fonksyon gen yon `TODO D-eat`. Ekran yo pa bezwen chanje.

| Fonksyon | Wòl |
|---|---|
| `getRestaurant()` | Restoran kiosk la mare ak li (selon kioskId) |
| `getMenu()` | Meni D-eat la, filtre ak `visibleKiosk` |
| `startPayment()` | MonCash / NatCash (QR oswa nimewo) oswa kat |
| `getPaymentStatus()` | Verifye peman an sou sèvè a |
| `submitOrder()` | Voye kòmand lan bay machann nan, **sèlman apre peman konfime** |
| `registerSms()` | Anrejistre nimewo pou SMS |

Lè tout fonksyon yo konekte, mete `DEMO_MODE = false` nan menm fichye a.

Done egzanp yo nan `src/data/sampleMenu.js`.

## Polis

- **Montserrat** (Google Fonts) pou tit yo.
- **Gotham** pou tèks yo. Gotham gen lisans, li pa sou Google Fonts: li chaje sèlman si li enstale sou tablèt la, oswa si w mete fichye woff2 ki gen lisans yo nan `public/fonts/` epi ajoute yo nan `@font-face` ki nan tèt `src/styles.css`. San li, tout tèks yo parèt an Montserrat.

## Enstale l sou tablèt la (plen ekran)

Sit la se yon PWA: lè l enstale, li louvri an plen ekran, an orizontal, san ba adrès. Li dwe sou pwòp domèn li ak **https**.

**Android (Chrome):** louvri sit la → meni ⋮ → **Install app** (oswa *Add to Home screen*) → louvri l depi ikòn D-eat la.
Pou kliyan yo pa soti: **Settings → Security → App pinning**, epi "pin" kiosk la.

**iPad (Safari):** Share → **Add to Home Screen** → louvri l depi ikòn nan. Pou bloke l: **Settings → Accessibility → Guided Access**.

Sa sit la fè poukont li (`src/kioskMode.js`):
- Si li pa an plen ekran, li retounen an plen ekran chak fwa yon moun manyen ekran an.
- Li bloke ekran an an orizontal lè navigatè a pèmèt sa.
- Li anpeche ekran an etenn pandan kiosk la louvri (Wake Lock).
- Pa gen meni long-press ni zoom ak de dwèt.
- Li kenbe yon kopi paj la (`public/sw.js`) pou l louvri menm si entènèt la fèb.

## GitHub Pages

Chak fwa yon chanjman rive sou branch `main`, GitHub bati kiosk la epi mete l an liy otomatikman (`.github/workflows/deploy.yml`).

Premye fwa a sèlman: nan repo a sou GitHub, ale nan **Settings → Pages**, epi anba **Source** chwazi **GitHub Actions**.
Sit la ap disponib sou `https://<non-itilizatè>.github.io/<non-repo>/`.
