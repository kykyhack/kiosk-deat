// Mòd kiosk: plen ekran, ekran an pa etenn, pa gen meni long-press, ak
// enstalasyon kòm aplikasyon (service worker). Tout etap yo an "try" paske
// chak navigatè pa sipòte tout bagay.

const inFrame = (() => { try { return window.self !== window.top; } catch { return true; } })();

function isFullscreenApp() {
  return window.matchMedia?.('(display-mode: fullscreen)').matches || !!document.fullscreenElement;
}

async function goFullscreen() {
  if (inFrame || isFullscreenApp()) return;
  const el = document.documentElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  } catch { /* navigatè a refize: nou eseye ankò nan pwochen manyen an */ }
  try { await screen.orientation?.lock?.('landscape'); } catch { /* pa sipòte */ }
}

let wakeLock = null;
async function keepAwake() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
    }
  } catch { wakeLock = null; }
}

export function startKioskMode() {
  // Chak manyen: si nou pa an plen ekran, nou retounen ladan l.
  window.addEventListener('pointerdown', () => { goFullscreen(); if (!wakeLock) keepAwake(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
  keepAwake();

  // Pa gen meni long-press, pa gen glise-pou-rafrechi, pa gen zoom ak de dwèt.
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

  // Service worker: sèlman sou pwòp domèn kiosk la (https), pa nan yon preview.
  if (!inFrame && 'serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}
