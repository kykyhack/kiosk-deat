import { useEffect, useRef, useState } from 'react';
import { useOrder, SCREENS } from './state/OrderContext.jsx';
import * as connector from './services/connector.js';
import { isPaused, subscribe } from './services/orderBus.js';
import Welcome from './screens/Welcome.jsx';
import Menu from './screens/Menu.jsx';
import ItemDetail from './screens/ItemDetail.jsx';
import Cart from './screens/Cart.jsx';
import NameTable from './screens/NameTable.jsx';
import Payment from './screens/Payment.jsx';
import Confirmation from './screens/Confirmation.jsx';
import { LIVE, kiosk as kioskApi, watch } from './services/backend.js';
import { Keypad } from './components/Common.jsx';

const IDLE_MS = 90_000; // apre 90 segonn san moun manyen ekran an, nou mande si moun nan la toujou
const WARN_SECONDS = 15;

export default function App() {
  const { state, t, actions } = useOrder();
  const [restaurant, setRestaurant] = useState(null);
  const [menu, setMenu] = useState(null);
  const [warn, setWarn] = useState(0);
  const lastTouch = useRef(Date.now());
  const [paused, setPausedState] = useState(isPaused());
  const [binding, setBinding] = useState(undefined);
  const refreshBinding = () => kioskApi.binding().then(setBinding).catch(() => {});

  // Kiosk la bay siy lavi chak minit; Super Admin wè l Online. Live: li li poz, estati ak meni an tou.
  useEffect(() => {
    refreshBinding();
    kioskApi.heartbeat();
    const id = setInterval(() => { kioskApi.heartbeat(); refreshBinding(); }, LIVE ? 20000 : 60000);
    const off = watch(refreshBinding, 60000);
    return () => { clearInterval(id); off(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (LIVE && binding) setPausedState(!!binding.kiosk.paused); }, [binding?.kiosk?.paused]); // eslint-disable-line react-hooks/exhaustive-deps
  const overridesKey = LIVE ? JSON.stringify(binding?.overrides || {}) : '';
  useEffect(() => { if (LIVE && binding) connector.getMenu().then(setMenu); }, [overridesKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Machann nan ka mete kiosk la an poz depi tablo li (demo: menm navigatè).
  useEffect(() => subscribe((type) => {
    if (type === 'pause') setPausedState(isPaused());
    if (type === 'menu') connector.getMenu().then(setMenu);
  }), []);
  useEffect(() => { if (paused && state.screen !== SCREENS.CONFIRMATION) actions.reset(); }, [paused]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!binding) return;
    Promise.all([connector.getRestaurant(), connector.getMenu()]).then(([r, m]) => {
      setRestaurant(r);
      setMenu(m);
    });
  }, [binding?.kiosk.id, binding?.restaurant?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  // Detektè inaktivite: pa aplike sou akèy la ak konfimasyon an (li gen pwòp revèy li).
  const idleWatched = state.screen !== SCREENS.WELCOME && state.screen !== SCREENS.CONFIRMATION;
  useEffect(() => {
    const touch = () => { lastTouch.current = Date.now(); setWarn(0); };
    window.addEventListener('pointerdown', touch);
    window.addEventListener('keydown', touch);
    return () => {
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
    };
  }, []);

  useEffect(() => {
    if (!idleWatched) { setWarn(0); return undefined; }
    lastTouch.current = Date.now();
    const id = setInterval(() => {
      const idle = Date.now() - lastTouch.current;
      if (idle < IDLE_MS) return;
      const left = WARN_SECONDS - Math.floor((idle - IDLE_MS) / 1000);
      if (left <= 0) { setWarn(0); actions.reset(); } else setWarn(left);
    }, 500);
    return () => clearInterval(id);
  }, [idleWatched, state.screen]); // eslint-disable-line react-hooks/exhaustive-deps

  if (binding === undefined) return <div className="loading"><span className="spinner" aria-label="…" /></div>;
  if (!binding) return <div className="kiosk" lang={state.lang}><Pairing t={t} onDone={refreshBinding} /></div>;
  if (binding.kiosk.status === 'disabled') {
    return (
      <div className="kiosk" lang={state.lang}>
        <div className="paused-screen" role="status"><div className="paused-card"><span className="paused-dot" aria-hidden="true" /><h2>{t.disabledTitle}</h2><p>{t.disabledText}</p></div></div>
      </div>
    );
  }
  if (!restaurant || !menu) {
    return <div className="loading"><span className="spinner" aria-label="…" /></div>;
  }

  let screen;
  switch (state.screen) {
    case SCREENS.MENU: screen = <Menu restaurant={restaurant} menu={menu} />; break;
    case SCREENS.ITEM: screen = <ItemDetail key={state.selectedItemId} menu={menu} />; break;
    case SCREENS.CART: screen = <Cart menu={menu} />; break;
    case SCREENS.NAME_TABLE: screen = <NameTable restaurant={restaurant} />; break;
    case SCREENS.PAYMENT: screen = <Payment restaurant={restaurant} />; break;
    case SCREENS.CONFIRMATION: screen = <Confirmation />; break;
    default: screen = <Welcome restaurant={restaurant} />;
  }

  return (
    <div className="kiosk" lang={state.lang}>
      <div className="ambient" aria-hidden="true"><span className="amb amb-1" /><span className="amb amb-2" /><span className="amb amb-3" /></div>
      {screen}
      {paused && (
        <div className="paused-screen" role="status">
          <div className="paused-card">
            <span className="paused-dot" aria-hidden="true" />
            <h2>{t.pausedTitle}</h2>
            <p>{t.pausedText}</p>
          </div>
        </div>
      )}
      {warn > 0 && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="idle-title">
          <div className="modal">
            <h2 id="idle-title">{t.stillThere}</h2>
            <p>{t.stillThereHint(warn)}</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => { setWarn(0); actions.reset(); }}>{t.startOver}</button>
              <button type="button" className="btn btn-primary" onClick={() => { lastTouch.current = Date.now(); setWarn(0); }}>{t.imHere}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Premye fwa yon tablèt louvri kiosk la: li antre kòd Super Admin nan te kreye a.
function Pairing({ t, onDone }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const submit = async (c) => {
    const r = await kioskApi.pair(c);
    if (!r.ok) { setError(r.error); setCode(''); return; }
    onDone();
  };
  const digit = (d) => {
    setError('');
    const next = (code + d).slice(0, 6);
    setCode(next);
    if (next.length === 6) submit(next);
  };
  return (
    <main className="screen pairing">
      <div className="pair-card">
        <div className="pair-mark"><span>D-</span>eat</div>
        <h1>{t.pairTitle}</h1>
        <p>{t.pairSub}</p>
        <div className={`pair-code ${error ? 'err' : ''}`}>
          {[0, 1, 2, 3, 4, 5].map((i) => <span key={i}>{code[i] || ''}</span>)}
        </div>
        {error && <p className="pair-error" role="alert">{error}</p>}
        <Keypad className="pair-keypad" onDigit={digit} onBackspace={() => setCode((c) => c.slice(0, -1))} onClear={() => setCode('')} clearLabel="C" />
        {!LIVE && <small>Demo: 482 913</small>}
      </div>
    </main>
  );
}
