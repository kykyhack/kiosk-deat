import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatHTG } from '../i18n.js';
import * as connector from '../services/connector.js';
import * as bus from '../services/orderBus.js';
import { makeDemoOrders } from './demoOrders.js';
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
const IconBox = (p) => <I {...p}><path d="M4 8l8-4 8 4v8l-8 4-8-4z" /><path d="M4 8l8 4 8-4M12 12v8" /></I>;

const DAYS = ['Dimanch', 'Lendi', 'Madi', 'Mèkredi', 'Jedi', 'Vandredi', 'Samdi'];
const MONTHS = ['Jan', 'Fev', 'Mas', 'Avr', 'Me', 'Jen', 'Jiy', 'Out', 'Sep', 'Okt', 'Nov', 'Des'];
const METHOD = { moncash: 'MonCash', natcash: 'NatCash', card: 'Kat debi', cash: 'Kach' };

const COLUMNS = [
  { status: 'new', title: 'Nouvo kòmann', tone: 'new' },
  { status: 'preparing', title: 'An preparasyon', tone: 'prep' },
  { status: 'ready', title: 'Pare pou remèt', tone: 'ready' },
];

const NAV = [
  { id: 'orders', label: 'Kòmann yo', Icon: IconOrders },
  { id: 'menu', label: 'Meni', Icon: IconMenuBook },
  { id: 'sales', label: 'Lavant', Icon: IconChart },
  { id: 'kiosk', label: 'Kiosk', Icon: IconTablet },
];

function minutesSince(t, now) {
  return Math.max(0, Math.floor((now - t) / 60000));
}

function loadOrders() {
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

export default function MerchantApp() {
  const [page, setPage] = useState('orders');
  const [orders, setOrders] = useState(loadOrders);
  const [paused, setPaused] = useState(bus.isPaused());
  const [now, setNow] = useState(Date.now());
  const [restaurant, setRestaurant] = useState(null);
  const [fresh, setFresh] = useState(() => new Set());
  const [printing, setPrinting] = useState(null);
  const known = useRef(new Set(orders.map((o) => o.id)));

  useEffect(() => { connector.getRestaurant().then(setRestaurant); }, []);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(id); }, []);

  // Nouvo kòmand ki soti nan kiosk kliyan an.
  useEffect(() => bus.subscribe((type) => {
    if (type === 'pause') setPaused(bus.isPaused());
    if (type !== 'orders') return;
    const next = bus.getOrders();
    const added = next.filter((o) => !known.current.has(o.id));
    added.forEach((o) => known.current.add(o.id));
    if (added.length) {
      beep();
      setFresh((s) => new Set([...s, ...added.map((o) => o.id)]));
      setTimeout(() => setFresh((s) => { const n = new Set(s); added.forEach((o) => n.delete(o.id)); return n; }), 8000);
    }
    setOrders(next);
  }), []);

  const update = useCallback((id, patch) => {
    const next = bus.getOrders().map((o) => (o.id === id ? { ...o, ...patch } : o));
    bus.saveOrders(next);
    setOrders(next);
  }, []);

  const advance = (o) => {
    if (o.status === 'unpaid') update(o.id, { status: 'new', paidAt: Date.now() });
    else if (o.status === 'new') update(o.id, { status: 'preparing', acceptedAt: Date.now() });
    else if (o.status === 'preparing') update(o.id, { status: 'ready', readyAt: Date.now() });
    else if (o.status === 'ready') update(o.id, { status: 'done', doneAt: Date.now() });
  };

  const togglePause = () => { bus.setPaused(!paused); setPaused(!paused); };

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

  const counts = useMemo(() => ({
    new: orders.filter((o) => o.status === 'new' || o.status === 'unpaid').length,
    unpaid: orders.filter((o) => o.status === 'unpaid').length,
    preparing: orders.filter((o) => o.status === 'preparing').length,
    ready: orders.filter((o) => o.status === 'ready').length,
  }), [orders]);

  const today = new Date(now);
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const todays = orders.filter((o) => o.createdAt >= startOfDay);
  const paidToday = todays.filter((o) => o.status !== 'unpaid');
  const salesToday = paidToday.reduce((s, o) => s + o.total, 0);
  const dateLabel = `${DAYS[today.getDay()]} ${today.getDate()} ${MONTHS[today.getMonth()]} ${today.getFullYear()}`;
  const hasDemo = orders.some((o) => o.demo);
  const initials = (restaurant?.name || 'RL').replace(/[^A-Za-zÀ-ÿ ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'RL';

  return (
    <div className="m-app">
      <aside className="m-side">
        <div className="m-brand">
          <span className="m-brand-word"><span>D-</span>eat</span>
          <span className="m-brand-tag">MACHANN</span>
        </div>
        <nav className="m-nav" aria-label="Meni tablo">
          {NAV.map(({ id, label, Icon }) => (
            <button type="button" key={id} className={`m-nav-item ${page === id ? 'on' : ''}`} aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}>
              <Icon size={22} />
              <span>{label}</span>
              {id === 'orders' && counts.new > 0 && <span className="m-nav-badge">{counts.new}</span>}
            </button>
          ))}
        </nav>
        <div className="m-side-foot">
          <span className="m-store"><IconStore size={20} /></span>
          <span className="m-store-text"><strong>{restaurant?.name || '…'}</strong><span>{restaurant?.kioskLabel}</span></span>
        </div>
      </aside>

      <main className="m-main">
        <header className="m-head">
          <div className="m-head-left">
            <h1>{page === 'orders' ? 'Kòmann an dirèk' : page === 'menu' ? 'Meni' : page === 'sales' ? 'Lavant' : 'Kiosk'}</h1>
            <span className={`m-status ${paused ? 'paused' : 'live'}`}>
              <i aria-hidden="true" />{paused ? 'Kiosk an poz' : 'Kiosk konekte'}
            </span>
            {hasDemo && <span className="m-demo">Done egzanp</span>}
          </div>
          <div className="m-head-right">
            <span className="m-date"><IconCalendar size={20} />{dateLabel}</span>
            <button type="button" className="m-icon-btn" aria-label={`${counts.new} nouvo kòmann`} onClick={() => setPage('orders')}>
              <IconBell size={22} />
              {counts.new > 0 && <span className="m-dot" />}
            </button>
            <span className="m-avatar" aria-hidden="true">{initials}</span>
          </div>
        </header>

        {page === 'orders' && (
          <>
            <section className="m-stats" aria-label="Rezime">
              <Stat tone="new" Icon={IconBag} label="Nouvo" value={String(counts.new).padStart(2, '0')} />
              <Stat tone="prep" Icon={IconChef} label="An preparasyon" value={String(counts.preparing).padStart(2, '0')} />
              <Stat tone="ready" Icon={IconCheck} label="Pare" value={String(counts.ready).padStart(2, '0')} />
              <Stat tone="sales" Icon={IconChart} label="Lavant jodi a" value={formatHTG(salesToday).replace(' HTG', '')} unit="HTG" />
              <button type="button" className={`m-pause ${paused ? 'resume' : ''}`} onClick={togglePause}>
                {paused ? <IconPlay size={20} /> : <IconPause size={20} />}
                {paused ? 'Relanse kiosk la' : 'Poz kiosk la'}
              </button>
            </section>

            <section className="m-board">
              {COLUMNS.map((col) => {
                const list = orders.filter((o) => o.status === col.status || (col.status === 'new' && o.status === 'unpaid')).sort((a, b) => (a.status === 'unpaid' ? 0 : 1) - (b.status === 'unpaid' ? 0 : 1) || a.createdAt - b.createdAt);
                return (
                  <div key={col.status} className={`m-col tone-${col.tone}`}>
                    <div className="m-col-head">
                      <h2>{col.title}</h2>
                      <span className="m-count">{String(list.length).padStart(2, '0')}</span>
                    </div>
                    <div className="m-col-list">
                      {list.length === 0 && <p className="m-empty">Pa gen kòmann la a pou kounye a.</p>}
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

        {page === 'menu' && <MenuPage />}
        {page === 'sales' && <SalesPage orders={paidToday} unpaid={todays.length - paidToday.length} />}
        {page === 'kiosk' && <KioskPage paused={paused} onToggle={togglePause} onReset={resetDemo} restaurant={restaurant} />}

        <footer className="m-foot"><IconClock size={16} />Kòmann yo mete tèt yo ajou poukont yo.</footer>
      </main>

      {printing && <Ticket o={printing} restaurant={restaurant} />}
    </div>
  );
}

function Stat({ tone, Icon, label, value, unit }) {
  return (
    <div className={`m-stat tone-${tone}`}>
      <span className="m-stat-icon"><Icon size={24} /></span>
      <span className="m-stat-text">
        <span className="m-stat-label">{label}</span>
        <span className="m-stat-value">{value}{unit && <small>{unit}</small>}</span>
      </span>
    </div>
  );
}

function OrderCard({ o, now, fresh, onAdvance, onPrint }) {
  const mins = minutesSince(o.createdAt, now);
  const late = o.status !== 'ready' && mins >= 15;
  const unpaid = o.status === 'unpaid';
  const action = unpaid ? 'Kach resevwa' : o.status === 'new' ? 'Aksepte' : o.status === 'preparing' ? 'Make pare' : 'Remèt kòmann';
  return (
    <article className={`m-card ${fresh ? 'fresh' : ''} ${unpaid ? 'unpaid' : ''}`}>
      <div className="m-card-top">
        <span className="m-num">{o.number}</span>
        <span className={`m-timer ${late ? 'late' : ''}`}><IconClock size={15} />{mins} min</span>
        <button type="button" className="m-print" onClick={onPrint} aria-label={`Enprime tikè ${o.number}`}><IconPrinter size={19} /></button>
      </div>
      <div className="m-chips">
        <span className="m-chip">
          {o.type === 'sou_plas' ? <IconUtensils size={15} /> : <IconBag size={15} />}
          {o.type === 'sou_plas' ? 'Sou plas' : 'Pou pote ale'}
        </span>
        {o.table && <span className="m-chip strong"><IconPin size={14} />Tab {o.table}</span>}
        <span className="m-name">{o.customerName}</span>
      </div>
      <ul className="m-items">
        {o.items.map((it, i) => (
          <li key={i}>
            <span className="m-qty">{it.qty} ×</span>
            <span className="m-item-text"><strong>{it.name}</strong>{it.detail && <span>{it.detail}</span>}</span>
          </li>
        ))}
      </ul>
      <div className="m-card-total">
        <span>Total</span>
        <strong>{formatHTG(o.total)}</strong>
        {unpaid
          ? <span className="m-paid due">Kach · poko peye</span>
          : <span className="m-paid"><IconCheck size={13} w={3} />{METHOD[o.payment?.method] || 'Peye'}</span>}
      </div>
      {unpaid && <p className="m-due-note">Kliyan an ap peye nan kès la. Pa prepare l anvan lajan an resevwa.</p>}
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
  useEffect(() => { load(); return bus.subscribe((t) => { if (t === 'menu') load(); }); }, []);
  if (!menu) return null;
  const set = (id, patch) => { bus.setMenuOverride(id, patch); load(); };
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

function SalesPage({ orders, unpaid }) {
  const total = orders.reduce((s, o) => s + o.total, 0);
  const byMethod = ['moncash', 'natcash', 'card', 'cash'].map((m) => {
    const list = orders.filter((o) => o.payment?.method === m);
    return { m, n: list.length, sum: list.reduce((s, o) => s + o.total, 0) };
  });
  const avg = orders.length ? total / orders.length : 0;
  const recent = [...orders].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <section className="m-panel m-sales">
      <div className="m-sales-row">
        <div className="m-kpi"><span>Total jodi a</span><strong>{formatHTG(total)}</strong></div>
        <div className="m-kpi"><span>Kòmann</span><strong>{orders.length}</strong></div>
        <div className="m-kpi"><span>Mwayèn pa kòmann</span><strong>{formatHTG(avg)}</strong></div>
        {unpaid > 0 && <div className="m-kpi small warn"><span>Ap tann kach</span><strong>{unpaid}</strong></div>}
        {byMethod.map((b) => (
          <div className="m-kpi small" key={b.m}><span>{METHOD[b.m]} · {b.n}</span><strong>{formatHTG(b.sum)}</strong></div>
        ))}
      </div>
      <div className="m-table-wrap">
        <table className="m-table">
          <thead><tr><th>Kòmann</th><th>Lè</th><th>Kliyan</th><th>Tip</th><th>Peman</th><th>Estati</th><th className="num">Total</th></tr></thead>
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
                  <td><span className={`m-pill s-${o.status}`}>{{ new: 'Nouvo', preparing: 'An preparasyon', ready: 'Pare', done: 'Remèt' }[o.status]}</span></td>
                  <td className="num"><strong>{formatHTG(o.total)}</strong></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function KioskPage({ paused, onToggle, onReset, restaurant }) {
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
          <span className="m-box-label">Aparèy</span>
          <dl className="m-dl">
            <div><dt>Non</dt><dd>{restaurant?.kioskLabel}</dd></div>
            <div><dt>Restoran</dt><dd>{restaurant?.name}</dd></div>
            <div><dt>Kòd koneksyon</dt><dd className="code">482 913</dd></div>
          </dl>
          <a className="m-link" href="./" target="_blank" rel="noopener"><IconExternal size={18} />Louvri ekran kliyan an</a>
        </div>
        <div className="m-box">
          <span className="m-box-label">Demo</span>
          <p>Louvri ekran kliyan an nan yon lòt onglè, pase yon kòmand, epi l ap parèt isit la ak yon son.</p>
          <button type="button" className="m-ghost" onClick={onReset}><IconBox size={18} />Remete kòmann egzanp yo</button>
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
