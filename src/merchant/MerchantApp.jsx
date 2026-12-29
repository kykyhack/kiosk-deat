import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatHTG } from '../i18n.js';
import * as connector from '../services/connector.js';
import * as bus from '../services/orderBus.js';
import * as platform from '../services/platform.js';
import { LIVE, merchant as merchantApi } from '../services/backend.js';
import { makeDemoOrders } from './demoOrders.js';
import logo from '../assets/logo-deat.png';
import MenuEditor from '../menu/MenuEditor.jsx';
import WalletPage from '../finance/WalletPage.jsx';
import { splitOrder, sumOrders } from '../services/commission.js';
import { IconBag, IconUtensils, IconClock, IconCheck, IconPin } from '../components/Icons.jsx';

// ── Ikòn tablo a ───────────────────────────────────────────
const sv = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
const I = ({ size = 22, w = 1.9, children }) => <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth={w} {...sv}>{children}</svg>;
const IconOrders = (p) => <I {...p}><path d="M6 3h12l1 4H5z" /><path d="M5 7v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7" /><path d="M9 11h6M9 15h4" /></I>;
const IconMenuBook = (p) => <I {...p}><path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z" /><path d="M8 7h6M8 11h6" /></I>;
const IconChart = (p) => <I {...p}><path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /></I>;
const IconTablet = (p) => <I {...p}><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M11 18h2" /></I>;
const IconPrinter = (p) => <I {...p}><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" /></I>;
const IconBell = (p) => <I {...p}><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></I>;
const IconCalendar = (p) => <I {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></I>;
const IconPause = (p) => <I {...p}><path d="M9 5v14M15 5v14" /></I>;
const IconPlay = (p) => <I {...p}><path d="M7 5l12 7-12 7z" /></I>;
const IconStore = (p) => <I {...p}><path d="M4 9l1.5-5h13L20 9" /><path d="M4 9h16v1a3 3 0 0 1-5.3 2 3 3 0 0 1-5.4 0A3 3 0 0 1 4 10z" /><path d="M5 12v8h14v-8" /><path d="M10 20v-5h4v5" /></I>;
const IconExternal = (p) => <I {...p}><path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" /></I>;
const IconChef = (p) => <I {...p}><path d="M7 14a4 4 0 1 1 1.5-7.7A4 4 0 0 1 16 6a4 4 0 1 1 1 8" /><path d="M7 14v6h10v-6" /></I>;
const IconWallet = (p) => <I {...p}><path d="M4 7a2 2 0 0 1 2-2h11v4" /><rect x="3" y="8" width="18" height="12" rx="2.5" /><path d="M16 14h2" /></I>;
const IconBox = (p) => <I {...p}><path d="M4 8l8-4 8 4v8l-8 4-8-4z" /><path d="M4 8l8 4 8-4M12 12v8" /></I>;

const DAYS = ['Dimanch', 'Lendi', 'Madi', 'Mèkredi', 'Jedi', 'Vandredi', 'Samdi'];
const MONTHS = ['Jan', 'Fev', 'Mas', 'Avr', 'Me', 'Jen', 'Jiy', 'Out', 'Sep', 'Okt', 'Nov', 'Des'];
const METHOD = { moncash: 'MonCash', natcash: 'NatCash', card: 'Kat debi', cash: 'Kach' };

const COLUMNS = [
  { status: 'new', title: 'Nouvo', tone: 'new', empty: 'Okenn nouvo kòmann.' },
  { status: 'preparing', title: 'Nan kizin', tone: 'prep', empty: 'Kizin nan lib.' },
  { status: 'ready', title: 'Pare pou remèt', tone: 'ready', empty: 'Anyen pa ap tann.' },
];

const NAV = [
  { id: 'orders', label: 'Kòmann', Icon: IconOrders },
  { id: 'menu', label: 'Meni', Icon: IconMenuBook },
  { id: 'sales', label: 'Lavant', Icon: IconChart },
  { id: 'wallet', label: 'Wallet', Icon: IconWallet },
  { id: 'kiosk', label: 'Kiosk', Icon: IconTablet },
];

function minutesSince(t, now) {
  return Math.max(0, Math.floor((now - t) / 60000));
}

function loadOrders() {
  if (LIVE) return [];
  let orders = bus.getOrders();
  if (!orders.length) {
    orders = makeDemoOrders();
    bus.saveOrders(orders);
  }
  return orders;
}

// Ti son lè yon nouvo kòmand rive (sèlman apre yon premye manyen sou ekran an).
let audioCtx = null;
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const play = (f, start) => {
      const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime + start);
      g.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + start + 0.25);
      o.connect(g).connect(audioCtx.destination); o.start(audioCtx.currentTime + start); o.stop(audioCtx.currentTime + start + 0.3);
    };
    play(880, 0); play(1175, 0.18);
  } catch { /* son pa disponib */ }
}

function MerchantBoard({ session, onLogout }) {
  const [page, setPage] = useState('orders');
  const [orders, setOrders] = useState(loadOrders);
  const [paused, setPaused] = useState(LIVE ? !!session.kiosks?.some((k) => k.paused) : bus.isPaused());
  const [now, setNow] = useState(Date.now());
  const restaurant = { name: session.restaurant.name, kioskLabel: session.restaurant.zone, id: session.restaurant.id };
  const [fresh, setFresh] = useState(() => new Set());
  const [printing, setPrinting] = useState(null);
  const known = useRef(new Set(orders.map((o) => o.id)));

  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);

  // Nouvo kòmand ki soti nan kiosk yo (demo: evènman; live: chak 3 segonn).
  const first = useRef(true);
  const refresh = useCallback(async () => {
    let next;
    try { next = await merchantApi.orders(session.restaurant.id); } catch { return; }
    if (!LIVE) next = bus.getOrders();
    const added = next.filter((o) => !known.current.has(o.id));
    added.forEach((o) => known.current.add(o.id));
    if (added.length && !first.current) {
      beep();
      setFresh((s) => new Set([...s, ...added.map((o) => o.id)]));
      setTimeout(() => setFresh((s) => { const n = new Set(s); added.forEach((o) => n.delete(o.id)); return n; }), 8000);
    }
    first.current = false;
    setOrders(next);
  }, [session.restaurant.id]);
  useEffect(() => {
    if (LIVE) { refresh(); const id = setInterval(refresh, 3000); return () => clearInterval(id); }
    first.current = false;
    return bus.subscribe((type) => { if (type === 'pause') setPaused(bus.isPaused()); if (type === 'orders') refresh(); });
  }, [refresh]);

  const update = useCallback((id, patch) => {
    setOrders((list) => list.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  }, []);

  const advance = async (o) => {
    const next = { unpaid: 'new', new: 'preparing', preparing: 'ready', ready: 'done' }[o.status];
    update(o.id, { status: next });
    try { await merchantApi.advance(o); } catch { /* */ }
    refresh();
  };


  const togglePause = () => { merchantApi.setPaused(!paused); setPaused(!paused); };

  const resetDemo = () => {
    const demo = makeDemoOrders();
    known.current = new Set(demo.map((o) => o.id));
    bus.saveOrders(demo);
    setOrders(demo);
  };

  const print = (o) => {
    setPrinting(o);
    setTimeout(() => { try { window.print(); } catch { /* */ } }, 50);
  };
  useEffect(() => {
    const done = () => setPrinting(null);
    window.addEventListener('afterprint', done);
    return () => window.removeEventListener('afterprint', done);
  }, []);

  const mine = useMemo(() => orders.filter((o) => (o.restaurantId || 'resto-demo') === restaurant.id), [orders, restaurant.id]);
  const counts = useMemo(() => ({
    new: mine.filter((o) => o.status === 'new' || o.status === 'unpaid').length,
    unpaid: mine.filter((o) => o.status === 'unpaid').length,
    preparing: mine.filter((o) => o.status === 'preparing').length,
    ready: mine.filter((o) => o.status === 'ready').length,
  }), [mine]);

  const today = new Date(now);
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const todays = mine.filter((o) => o.createdAt >= startOfDay);
  const paidToday = todays.filter((o) => o.status !== 'unpaid');
  const salesToday = paidToday.reduce((s, o) => s + o.total, 0);
  const clock = `${String(today.getHours()).padStart(2, '0')}:${String(today.getMinutes()).padStart(2, '0')}`;
  const dateLabel = `${DAYS[today.getDay()]} ${today.getDate()} ${MONTHS[today.getMonth()]} ${today.getFullYear()}`;
  const hasDemo = mine.some((o) => o.demo);
  const initials = (restaurant?.name || 'RL').replace(/[^A-Za-zÀ-ÿ ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'RL';

  return (
    <div className="m-app">
      <aside className="m-side">
        <div className="m-brand">
          <img className="m-logo" src={logo} alt="D-eat Food and Grocery" />
        </div>
        <nav className="m-nav" aria-label="Meni tablo">
          {NAV.map(({ id, label, Icon }) => (
            <button type="button" key={id} className={`m-nav-item ${page === id ? 'on' : ''}`} aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}>
              <Icon size={24} w={1.7} />
              <span className="m-nav-label">{label}</span>
              {id === 'orders' && counts.new > 0 && <span className="m-nav-badge">{counts.new}</span>}
            </button>
          ))}
        </nav>
        <button type="button" className={`m-side-live ${paused ? 'paused' : ''}`} onClick={togglePause} aria-label={paused ? 'Relanse kiosk la' : 'Mete kiosk la an poz'}>
          <i aria-hidden="true" />
          <span>{paused ? 'Poz' : 'An liy'}</span>
        </button>
        <button type="button" className="m-side-out" onClick={onLogout} aria-label="Dekonekte">
          <span className="m-side-avatar">{session.merchant.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
          <span>Soti</span>
        </button>
      </aside>

      <main className="m-main">
        <header className="m-head">
          <div className="m-head-left">
            <h1>{page === 'orders' ? <>Kòmann <em>an dirèk</em></> : page === 'menu' ? <>Meni <em>restoran</em></> : page === 'sales' ? <>Lavant <em>jodi a</em></> : page === 'wallet' ? <>Wallet <em>global</em></> : <>Kiosk <em>D-eat</em></>}{hasDemo && <span className="m-demo">Demo</span>}</h1>
            <p className="m-meta">
              <span>{restaurant.name}</span>
              <span>{session.merchant.name} · {session.merchant.role === 'owner' ? 'Pwopriyetè' : 'Kesye'}</span>
              <span>{dateLabel}</span>
              <span>{clock}</span>
            </p>
          </div>
          {page === 'orders' && (
            <div className="m-figures" aria-label="Rezime">
              <Figure label="Nouvo" value={counts.new} accent />
              <Figure label="Nan kizin" value={counts.preparing} />
              <Figure label="Pare" value={counts.ready} />
              <Figure label="Lavant (HTG)" value={formatHTG(salesToday).replace(' HTG', '')} wide />
              <button type="button" className={`m-pause ${paused ? 'resume' : ''}`} onClick={togglePause}>
                {paused ? <IconPlay size={18} /> : <IconPause size={18} />}
                <span>{paused ? 'Relanse kiosk la' : 'Poz kiosk la'}</span>
              </button>
            </div>
          )}
        </header>

        {page === 'orders' && (
          <>
            <section className="m-board">
              {COLUMNS.map((col) => {
                const list = mine.filter((o) => o.status === col.status || (col.status === 'new' && o.status === 'unpaid')).sort((a, b) => (a.status === 'unpaid' ? 0 : 1) - (b.status === 'unpaid' ? 0 : 1) || a.createdAt - b.createdAt);
                return (
                  <div key={col.status} className={`m-col tone-${col.tone}`}>
                    <div className="m-col-head">
                      <h2>{col.title}</h2>
                      <span className="m-count">{list.length}</span>
                    </div>
                    <div className="m-col-list">
                      {list.length === 0 && <p className="m-empty">{col.empty}</p>}
                      {list.map((o) => (
                        <OrderCard key={o.id} o={o} now={now} fresh={fresh.has(o.id)} onAdvance={() => advance(o)} onPrint={() => print(o)} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>
          </>
        )}

        {page === 'wallet' && <WalletPage restaurantName={session.restaurant.name} />}
        {page === 'menu' && <MenuEditor role="merchant" restaurantId={session.restaurant.id} />}
        {page === 'sales' && <SalesPage orders={paidToday} unpaid={todays.length - paidToday.length} restaurant={session.restaurant} />}
        {page === 'kiosk' && <KioskPage paused={paused} onToggle={togglePause} onReset={resetDemo} restaurant={restaurant} kiosks={session.kiosks || []} />}

      </main>

      {printing && <Ticket o={printing} restaurant={restaurant} />}
    </div>
  );
}

function Figure({ label, value, accent, wide }) {
  return (
    <div className={`m-fig ${accent ? 'accent' : ''} ${wide ? 'wide' : ''}`}>
      <strong>{typeof value === 'number' ? String(value).padStart(2, '0') : value}</strong>
      <span>{label}</span>
    </div>
  );
}

function elapsed(t, now) {
  const sec = Math.max(0, Math.floor((now - t) / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function OrderCard({ o, now, fresh, onAdvance, onPrint }) {
  const mins = minutesSince(o.createdAt, now);
  const unpaid = o.status === 'unpaid';
  const level = o.status === 'ready' ? 'ok' : mins >= 15 ? 'late' : mins >= 8 ? 'warn' : 'ok';
  const pct = Math.min(100, ((now - o.createdAt) / (15 * 60000)) * 100);
  const action = unpaid ? 'Kach resevwa' : o.status === 'new' ? 'Aksepte' : o.status === 'preparing' ? 'Make pare' : 'Remèt kòmann';
  const count = o.items.reduce((n, it) => n + it.qty, 0);
  return (
    <article className={`m-card s-${o.status} lv-${level} ${fresh ? 'fresh' : ''}`}>
      {unpaid && <div className="m-due-band">Kach · ap tann peman nan kès la</div>}
      <header className="m-card-head">
        <div className="m-card-id">
          <span className="m-num">{o.number}</span>
          <span className="m-sub">
            {o.type === 'sou_plas' ? 'Sou plas' : 'Pou pote ale'} · {o.customerName}
          </span>
        </div>
        {o.table
          ? <div className="m-table-tag"><span>Tab</span><strong>{o.table.replace('D-', '')}</strong></div>
          : <div className="m-table-tag go"><IconBag size={20} /></div>}
      </header>
      <div className="m-time">
        <span className="m-clock"><IconClock size={14} />{elapsed(o.createdAt, now)}</span>
        <span className="m-bar"><i style={{ width: `${o.status === 'ready' ? 100 : pct}%` }} /></span>
        <button type="button" className="m-print" onClick={onPrint} aria-label={`Enprime tikè ${o.number}`}><IconPrinter size={17} /></button>
      </div>
      <ul className="m-items">
        {o.items.map((it, i) => (
          <li key={i}>
            <span className="m-qty">{it.qty}</span>
            <span className="m-item-text"><strong>{it.name}</strong>{it.detail && <span>{it.detail}</span>}</span>
          </li>
        ))}
      </ul>
      <div className="m-perf" aria-hidden="true" />
      <div className="m-card-total">
        <span className="m-count-items">{count} atik</span>
        <span className="m-method">{unpaid ? 'Poko peye' : METHOD[o.payment?.method] || 'Peye'}</span>
        <strong>{formatHTG(o.total)}</strong>
      </div>
      <button type="button" className={`m-action a-${o.status}`} onClick={onAdvance}>{action}</button>
    </article>
  );
}

function Toggle({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`m-switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

function MenuPage() {
  const [menu, setMenu] = useState(null);
  const load = () => connector.getFullMenu().then(setMenu);
  useEffect(() => { load(); return LIVE ? undefined : bus.subscribe((t) => { if (t === 'menu') load(); }); }, []);
  if (!menu) return null;
  const set = async (id, patch) => { await merchantApi.setOverride(id, patch); load(); };
  return (
    <section className="m-panel">
      <p className="m-panel-intro">Chanjman yo parèt touswit sou kiosk la. Yon plat ki "fini" rete vizib, men kliyan yo pa ka kòmande l.</p>
      <div className="m-table-wrap">
        <table className="m-table">
          <thead><tr><th>Plat</th><th>Kategori</th><th className="num">Pri</th><th>Disponib</th><th>Sou kiosk</th><th>Sou app</th></tr></thead>
          <tbody>
            {menu.items.map((it) => (
              <tr key={it.id} className={it.available ? '' : 'off'}>
                <td><strong>{it.name}</strong></td>
                <td>{menu.categories.find((c) => c.id === it.categoryId)?.name}</td>
                <td className="num">{formatHTG(it.price)}</td>
                <td><Toggle on={it.available} label={`${it.name} disponib`} onChange={(v) => set(it.id, { available: v })} /></td>
                <td><Toggle on={it.visibleKiosk} label={`${it.name} sou kiosk`} onChange={(v) => set(it.id, { visibleKiosk: v })} /></td>
                <td><Toggle on={it.visibleApp} label={`${it.name} sou app`} onChange={(v) => set(it.id, { visibleApp: v })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SalesPage({ orders, unpaid, restaurant }) {
  const total = orders.reduce((s, o) => s + o.total, 0);
  const sum = sumOrders(orders, () => restaurant);
  const byMethod = ['moncash', 'natcash', 'card', 'cash'].map((m) => {
    const list = orders.filter((o) => o.payment?.method === m);
    return { m, n: list.length, sum: list.reduce((s, o) => s + o.total, 0) };
  });
  const avg = orders.length ? total / orders.length : 0;
  const recent = [...orders].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <section className="m-panel m-sales">
      <div className="m-sales-row">
        <div className="m-kpi"><span>Lavant brit jodi a</span><strong>{formatHTG(total)}</strong></div>
        <div className="m-kpi"><span>Komisyon D-eat ({Number(restaurant?.commissionPct || 0)}%)</span><strong className="m-neg">− {formatHTG(sum.commission)}</strong></div>
        <div className="m-kpi"><span>Lòt komisyon (frè peman)</span><strong className="m-neg">− {formatHTG(sum.fee)}</strong></div>
        <div className="m-kpi"><span>Net pou restoran an</span><strong className="m-pos">{formatHTG(sum.net)}</strong></div>
        <div className="m-kpi small"><span>Kòmann</span><strong>{orders.length}</strong></div>
        <div className="m-kpi small"><span>Mwayèn pa kòmann</span><strong>{formatHTG(avg)}</strong></div>
        {unpaid > 0 && <div className="m-kpi small warn"><span>Ap tann kach</span><strong>{unpaid}</strong></div>}
        {byMethod.map((b) => (
          <div className="m-kpi small" key={b.m}><span>{METHOD[b.m]} · {b.n}</span><strong>{formatHTG(b.sum)}</strong></div>
        ))}
      </div>
      <div className="m-table-wrap">
        <table className="m-table">
          <thead><tr><th>Kòmann</th><th>Lè</th><th>Kliyan</th><th>Tip</th><th>Peman</th><th>Estati</th><th className="num">Total</th><th className="num">Komisyon</th><th className="num">Net</th></tr></thead>
          <tbody>
            {recent.map((o) => {
              const d = new Date(o.createdAt);
              return (
                <tr key={o.id}>
                  <td><strong>{o.number}</strong></td>
                  <td>{String(d.getHours()).padStart(2, '0')}:{String(d.getMinutes()).padStart(2, '0')}</td>
                  <td>{o.customerName}</td>
                  <td>{o.type === 'sou_plas' ? `Sou plas${o.table ? ' · ' + o.table : ''}` : 'Pou pote ale'}</td>
                  <td>{METHOD[o.payment?.method]}</td>
                  <td><span className={`m-pill s-${o.status}`}>{{ new: 'Nouvo', preparing: 'Nan kizin', ready: 'Pare', done: 'Remèt' }[o.status]}</span></td>
                  <td className="num"><strong>{formatHTG(o.total)}</strong></td>
                  <td className="num m-neg">{formatHTG(splitOrder(o, restaurant).commission + splitOrder(o, restaurant).fee)}</td>
                  <td className="num">{formatHTG(splitOrder(o, restaurant).net)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function KioskPage({ paused, onToggle, onReset, kiosks }) {
  return (
    <section className="m-panel m-kiosk">
      <div className="m-kiosk-grid">
        <div className="m-box">
          <span className="m-box-label">Estati</span>
          <div className={`m-big-status ${paused ? 'paused' : 'live'}`}><i />{paused ? 'An poz' : 'Konekte, ap pran kòmann'}</div>
          <p>{paused ? 'Kliyan yo wè yon mesaj ki di yo pase nan kès la.' : 'Kliyan yo ka kòmande sou kiosk la kounye a.'}</p>
          <button type="button" className={`m-pause ${paused ? 'resume' : ''}`} onClick={onToggle}>
            {paused ? <IconPlay size={20} /> : <IconPause size={20} />}{paused ? 'Relanse kiosk la' : 'Mete kiosk la an poz'}
          </button>
        </div>
        <div className="m-box">
          <span className="m-box-label">Kiosk restoran an</span>
          <dl className="m-dl">
            {kiosks.map((k) => (
              <div key={k.id}><dt>{k.label} · {k.place}</dt><dd className={platform.kioskOnline(k) ? 'ok' : 'off'}>{k.status === 'disabled' ? 'Dezaktive' : platform.kioskOnline(k) ? 'Online' : 'Offline'}</dd></div>
            ))}
          </dl>
          <p>Se D-eat ki kreye ak konekte kiosk yo. Kontakte D-eat pou ajoute yon lòt.</p>
          <a className="m-link" href={import.meta.env.VITE_KIOSK_URL || './'} target="_blank" rel="noopener"><IconExternal size={18} />Louvri ekran kliyan an</a>
        </div>
        <div className="m-box">
          <span className="m-box-label">Demo</span>
          <p>Louvri ekran kliyan an nan yon lòt onglè, pase yon kòmand, epi l ap parèt isit la ak yon son.</p>
          {!LIVE && <button type="button" className="m-ghost" onClick={onReset}><IconBox size={18} />Remete kòmann egzanp yo</button>}
        </div>
      </div>
    </section>
  );
}

function Ticket({ o, restaurant }) {
  const d = new Date(o.createdAt);
  return (
    <div className="m-ticket" aria-hidden="true">
      <div className="t-center"><strong>{restaurant?.name}</strong><br />{restaurant?.kioskLabel}</div>
      <div className="t-num">{o.number}</div>
      <div className="t-center">{o.type === 'sou_plas' ? `SOU PLAS${o.table ? ' · TAB ' + o.table : ''}` : 'POU POTE ALE'}<br />{o.customerName}</div>
      <div className="t-line" />
      {o.items.map((it, i) => (
        <div key={i} className="t-item"><span>{it.qty} × {it.name}{it.detail ? <em> ({it.detail})</em> : null}</span><span>{formatHTG(it.unitPrice * it.qty)}</span></div>
      ))}
      <div className="t-line" />
      <div className="t-item t-total"><span>TOTAL</span><span>{formatHTG(o.total)}</span></div>
      <div className="t-center">Peye ak {METHOD[o.payment?.method]}<br />{d.toLocaleDateString('fr-FR')} {d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</div>
    </div>
  );
}

// ── Login machann ─────────────────────────
export default function MerchantApp() {
  const [session, setSession] = useState(undefined);
  const load = () => merchantApi.session().then(setSession).catch(() => setSession(null));
  useEffect(() => { load(); }, []);
  if (session === undefined) return null;
  if (!session) return <MerchantLogin onDone={load} />;
  return <MerchantBoard key={session.merchant.id} session={session} onLogout={() => { merchantApi.logout(); setSession(null); }} />;
}

function MerchantLogin({ onDone }) {
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [field, setField] = useState('phone');
  const [error, setError] = useState('');
  const fmtPhone = phone.replace(/(\d{4})(?=\d)/, '$1 ');
  const key = (k) => {
    setError('');
    const set = field === 'phone' ? setPhone : setPin;
    const max = field === 'phone' ? 8 : 4;
    if (k === 'C') return set('');
    if (k === '⌫') return set((v) => v.slice(0, -1));
    return set((v) => (v.length >= max ? v : v + k));
  };
  useEffect(() => { if (field === 'phone' && phone.length === 8) setField('pin'); }, [phone, field]);
  const submit = async () => {
    const r = await merchantApi.login(phone, pin);
    if (!r.ok) { setError(r.error); setPin(''); return; }
    onDone();
  };
  useEffect(() => { if (pin.length === 4 && phone.length === 8) submit(); }, [pin]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="auth">
      <section className="auth-side">
        <img className="auth-logo" src={logo} alt="D-eat Food and Grocery" />
        <div>
          <h1>Espas <em>machann</em></h1>
          <p>Swiv kòmann kiosk yo an dirèk, konfime peman kach yo, epi jere meni restoran ou.</p>
        </div>
        <small>Pa gen kont? Se D-eat ki kreye kont machann yo. Rele sèvis kliyan D-eat.</small>
      </section>
      <section className="auth-main">
        <h2>Konekte</h2>
        <button type="button" className={`auth-field ${field === 'phone' ? 'on' : ''}`} onClick={() => setField('phone')}>
          <span>Telefòn</span><strong>{phone ? `+509 ${fmtPhone}` : <i>+509 ____ ____</i>}</strong>
        </button>
        <button type="button" className={`auth-field ${field === 'pin' ? 'on' : ''}`} onClick={() => setField('pin')}>
          <span>PIN</span>
          <strong className="auth-pin">{[0, 1, 2, 3].map((i) => <b key={i} className={i < pin.length ? 'on' : ''} />)}</strong>
        </button>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="auth-keypad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => (
            <button type="button" key={k} onClick={() => key(k)} className={k === 'C' || k === '⌫' ? 'soft' : ''} aria-label={k === '⌫' ? 'Efase' : k}>{k}</button>
          ))}
        </div>
        <button type="button" className="auth-submit" disabled={phone.length !== 8 || pin.length !== 4} onClick={submit}>Antre</button>
        {!LIVE && <small className="auth-demo">Demo: telefòn 3700 0000 · PIN 1234</small>}
      </section>
    </div>
  );
}
