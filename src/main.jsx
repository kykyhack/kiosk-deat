import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { OrderProvider } from './state/OrderContext.jsx';
import App from './App.jsx';
import { startKioskMode } from './kioskMode.js';
import './styles.css';

startKioskMode();

// Klavye tablèt la pa dwe chanje gwosè ekran an: nou fikse dimansyon yo lè paj la louvri,
// epi nou mete yo ajou sèlman lè tablèt la vire (lajè a chanje) oswa lè pa gen chan ki ouvri.
(function lockViewport() {
  const root = document.documentElement;
  let w = 0;
  let h = 0;
  const typing = () => {
    const el = document.activeElement;
    return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.inputMode !== 'none' && !['radio', 'checkbox', 'button'].includes(el.type);
  };
  const apply = (force) => {
    const nw = window.innerWidth;
    const nh = window.innerHeight;
    const rotated = Math.abs(nw - w) > 40;
    if (!force && !rotated && (typing() || nh < h)) return; // klavye a louvri: pa touche anyen
    w = nw; h = nh;
    root.style.setProperty('--kiosk-w', `${w}px`);
    // Sou iPad, espas ba eta a (lè, siyal) pa fè pati zòn kiosk la.
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px);visibility:hidden';
    document.body.appendChild(probe);
    const top = probe.offsetHeight || 0;
    probe.remove();
    root.style.setProperty('--kiosk-h', `${h}px`);
    root.style.setProperty('--kiosk-h-inner', `${h - top}px`);
  };
  apply(true);
  window.addEventListener('resize', () => apply(false));
  window.addEventListener('orientationchange', () => setTimeout(() => apply(true), 300));
  document.addEventListener('focusout', () => setTimeout(() => apply(false), 350));

  // Si klavye a kouvri chan kliyan an ap ekri a, nou monte ekran an jis ase pou l parèt.
  const vv = window.visualViewport;
  const app = () => document.getElementById('root');
  const lift = () => {
    const el = document.activeElement;
    const r = app();
    if (!r) return;
    if (!vv || !typing()) { r.style.transform = ''; return; }
    r.style.transform = '';
    const bottom = el.getBoundingClientRect().bottom + 16;
    const visible = vv.height + vv.offsetTop;
    const shift = Math.max(0, bottom - visible);
    r.style.transition = 'transform 0.2s ease';
    r.style.transform = shift ? `translateY(${-shift}px)` : '';
  };
  if (vv) vv.addEventListener('resize', lift);
  document.addEventListener('focusin', () => setTimeout(lift, 300));
  document.addEventListener('focusout', () => setTimeout(lift, 50));
})();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <OrderProvider>
      <App />
    </OrderProvider>
  </StrictMode>
);
