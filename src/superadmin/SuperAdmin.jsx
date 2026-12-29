import { useEffect, useState } from 'react';
import * as platform from '../services/platform.js';
import { LIVE, admin as api } from '../services/backend.js';
import * as bus from '../services/orderBus.js';
import { formatHTG } from '../i18n.js';
import logo from '../assets/logo-deat.png';
import MenuEditor from '../menu/MenuEditor.jsx';
import FinancePage from '../finance/FinancePage.jsx';
import { splitOrder, sumOrders } from '../services/commission.js';

// ── Ikòn ─────────────────────────────────────────────
const sv = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
const I = ({ size = 22, w = 1.8, children }) => <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth={w} {...sv}>{children}</svg>;
const IcGrid = (p) => <I {...p}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></I>;
const IcBag = (p) => <I {...p}><path d="M6 8h12l-1 12H7z" /><path d="M9 8a3 3 0 0 1 6 0" /></I>;
const IcStore = (p) => <I {...p}><path d="M4 9l1.5-5h13L20 9" /><path d="M4 9h16v1a3 3 0 0 1-5.3 2 3 3 0 0 1-5.4 0A3 3 0 0 1 4 10z" /><path d="M5 12v8h14v-8" /><path d="M10 20v-5h4v5" /></I>;
const IcKiosk = (p) => <I {...p}><rect x="5" y="3" width="14" height="13" rx="2" /><path d="M12 16v4M8 21h8" /></I>;
const IcUsers = (p) => <I {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></I>;
const IcUser = (p) => <I {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></I>;
const IcChart = (p) => <I {...p}><path d="M5 20v-6M10 20V9M15 20v-9M20 20V5" /></I>;
const IcGear = (p) => <I {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></I>;
const IcPin = (p) => <I {...p}><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></I>;
const IcChevron = (p) => <I {...p}><path d="M6 9l6 6 6-6" /></I>;
const IcBell = (p) => <I {...p}><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></I>;
const IcPlus = (p) => <I {...p}><path d="M12 5v14M5 12h14" /></I>;
const IcSearch = (p) => <I {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></I>;
const IcDots = () => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8" fill="currentColor" /><circle cx="12" cy="12" r="1.8" fill="currentColor" /><circle cx="19" cy="12" r="1.8" fill="currentColor" /></svg>;
const IcCard = (p) => <I {...p}><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18" /></I>;
const IcGlobe = (p) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></I>;
const IcLayers = (p) => <I {...p}><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 13l9 5 9-5" /></I>;
const IcSync = (p) => <I {...p}><path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3" /><path d="M18 3v4h-4M6 21v-4h4" /></I>;
const IcKey = (p) => <I {...p}><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M16 7l3 3" /></I>;
const IcOut = (p) => <I {...p}><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4M6 12h10" /></I>;
const IcMenu = (p) => <I {...p}><path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z" /><path d="M8 7h6M8 11h6M8 15h4" /></I>;
const IcX = (p) => <I {...p}><path d="M6 6l12 12M18 6L6 18" /></I>;

const NAV = [
  { id: 'dashboard', label: 'Tablo', Icon: IcGrid },
  { id: 'orders', label: 'Kòmann yo', Icon: IcBag },
  { id: 'restaurants', label: 'Restoran', Icon: IcStore },
  { id: 'kiosks', label: 'Kiosk', Icon: IcKiosk },
  { id: 'menu', label: 'Meni / Store', Icon: IcMenu },
  { id: 'merchants', label: 'Machann', Icon: IcUsers },
  { id: 'customers', label: 'Kliyan', Icon: IcUser },
  { id: 'sales', label: 'Finans & Wallet', Icon: IcChart },
  { id: 'settings', label: 'Paramèt', Icon: IcGear },
];
const TITLES = { dashboard: 'Tablo jeneral', orders: 'Kòmann yo', restaurants: 'Restoran', menu: 'Meni restoran', kiosks: 'Jesyon kiosk', merchants: 'Kont machann', customers: 'Kont kliyan', sales: 'Finans ak wallet', settings: 'Paramèt' };
const fmtPhone = (p) => (p ? `+509 ${p.replace(/(\d{4})(?=\d)/, '$1 ')}` : '—');
const fmtNum = (n) => Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ');

function ago(t) {
  if (!t) return 'Poko konekte';
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 2) return 'Kounye a';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} èdtan`;
  return `${Math.floor(h / 24)} jou`;
}

function kioskState(k) {
  if (k.status === 'disabled') return { id: 'disabled', label: 'Dezaktive' };
  if (k.status === 'pending') return { id: 'pending', label: 'An atant' };
  return platform.kioskOnline(k) ? { id: 'online', label: 'Online' } : { id: 'offline', label: 'Offline' };
}

// Desen kiosk la (aparèy la), ak logo ofisyèl D-eat la sou ekran an.
export function KioskDevice({ off }) {
  return (
    <svg className="sa-device" viewBox="0 0 100 200" aria-hidden="true">
      <defs>
        <linearGradient id="sa-body" x1="0" x2="1"><stop offset="0" stopColor="#E9E9E9" /><stop offset="0.35" stopColor="#FFFFFF" /><stop offset="1" stopColor="#D9D9D9" /></linearGradient>
        <linearGradient id="sa-pole" x1="0" x2="1"><stop offset="0" stopColor="#CFCFCF" /><stop offset="0.45" stopColor="#FAFAFA" /><stop offset="1" stopColor="#C4C4C4" /></linearGradient>
        <linearGradient id="sa-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2A2A2A" /><stop offset="1" stopColor="#080808" /></linearGradient>
      </defs>
      <ellipse cx="50" cy="194" rx="30" ry="3.2" fill="rgba(0,0,0,0.12)" />
      <rect x="27" y="185" width="46" height="7" rx="2" fill="url(#sa-pole)" />
      <rect x="43" y="112" width="14" height="75" rx="2" fill="url(#sa-pole)" />
      <rect x="22" y="6" width="56" height="110" rx="6" fill="url(#sa-body)" stroke="#D2D2D2" strokeWidth="0.6" />
      <rect x="25.5" y="10" width="49" height="72" rx="3" fill="url(#sa-glass)" />
      {!off && <image href={logo} x="31" y="38" width="38" height="13.7" preserveAspectRatio="xMidYMid meet" />}
      <path d="M25.5 10 L52 10 L30 82 L25.5 82 Z" fill="rgba(255,255,255,0.05)" />
      <rect x="31" y="94" width="18" height="2" rx="1" fill="#8F8F8F" />
      <rect x="56" y="88" width="11" height="16" rx="2" fill="#2B2B2B" />
      <rect x="58" y="90" width="7" height="5" rx="1" fill="#4A6FA5" />
    </svg>
  );
}

export default function SuperAdmin() {
  const [session, setSession] = useState(() => api.hasSession());
  if (!session) return <SuperLogin onDone={() => setSession(api.hasSession())} />;
  return <Console onLogout={() => { api.logout(); setSession(false); }} />;
}

function Console({ onLogout }) {
  const [page, setPage] = useState('kiosks');
  const [data, setData] = useState(null);
  const [orders, setOrders] = useState([]);
  const [resto, setResto] = useState('all');
  const [restoOpen, setRestoOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);

  const refresh = async () => {
    try { const d = await api.overview(); setData(d); setOrders(d.orders || []); } catch (e) { if (e.status === 401) onLogout(); }
  };
  useEffect(() => {
    refresh();
    const offA = LIVE ? () => {} : platform.subscribe(refresh);
    const offB = LIVE ? () => {} : bus.subscribe(refresh);
    const id = setInterval(refresh, LIVE ? 10000 : 30000);
    return () => { offA(); offB(); clearInterval(id); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { refresh(); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps
  const say = (t) => { setToast(t); clearTimeout(say.t); say.t = setTimeout(() => setToast(null), 2800); };

  if (!data) return <div className="sa"><p className="sa-empty" style={{ margin: 'auto' }}>Chajman…</p></div>;
  const restoName = resto === 'all' ? 'Tout restoran' : data.restaurants.find((r) => r.id === resto)?.name;
  const inResto = (id) => resto === 'all' || id === resto;
  const startOfDay = new Date(new Date().setHours(0, 0, 0, 0)).getTime();
  const ordersToday = orders.filter((o) => o.createdAt >= startOfDay && inResto(o.restaurantId || 'resto-demo'));

  const openMenu = (rid) => { setResto(rid); setPage('menu'); };
  const ctx = { data, orders, ordersToday, resto, inResto, refresh, say, setModal, setPage, openMenu };

  return (
    <div className="sa">
      <aside className="sa-side">
        <img className="sa-logo" src={logo} alt="D-eat Food and Grocery" />
        <span className="sa-role">Super Admin</span>
        <nav className="sa-nav" aria-label="Meni">
          {NAV.map(({ id, label, Icon }) => (
            <button type="button" key={id} className={page === id ? 'on' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}>
              <Icon size={22} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sa-side-foot">
          <button type="button" onClick={onLogout}><IcOut size={22} /><span>Dekonekte</span></button>
        </div>
      </aside>

      <main className="sa-main">
        <header className="sa-head">
          <h1>{TITLES[page]}</h1>
          <span className="sa-head-sep" />
          <div className="sa-resto">
            <button type="button" onClick={() => setRestoOpen((v) => !v)} aria-expanded={restoOpen}><IcPin size={20} /><span>{restoName}</span><IcChevron size={18} /></button>
            {restoOpen && (
              <div className="sa-pop" role="menu">
                <button type="button" className={resto === 'all' ? 'on' : ''} onClick={() => { setResto('all'); setRestoOpen(false); }}>Tout restoran</button>
                {data.restaurants.map((r) => (
                  <button type="button" key={r.id} className={resto === r.id ? 'on' : ''} onClick={() => { setResto(r.id); setRestoOpen(false); }}>{r.name}<small>{r.zone}</small></button>
                ))}
              </div>
            )}
          </div>
          <div className="sa-head-right">
            <button type="button" className="sa-bell" aria-label="Notifikasyon"><IcBell size={24} /><i /></button>
            <span className="sa-avatar">SA<IcChevron size={16} /></span>
            {page === 'restaurants' && <button type="button" className="sa-primary" onClick={() => setModal({ type: 'restaurant' })}><IcPlus size={20} w={2.4} />Ajoute restoran</button>}
            {page === 'merchants' && <button type="button" className="sa-primary" onClick={() => setModal({ type: 'merchant' })}><IcPlus size={20} w={2.4} />Ajoute machann</button>}
            {(page === 'kiosks' || page === 'dashboard') && <button type="button" className="sa-primary" onClick={() => setModal({ type: 'kiosk' })}><IcPlus size={20} w={2.4} />Ajoute kiosk</button>}
          </div>
        </header>

        {page === 'kiosks' && <KiosksPage {...ctx} />}
        {page === 'dashboard' && <DashboardPage {...ctx} />}
        {page === 'restaurants' && <RestaurantsPage {...ctx} />}
        {page === 'merchants' && <MerchantsPage {...ctx} />}
        {page === 'customers' && <CustomersPage {...ctx} />}
        {page === 'orders' && <OrdersPage {...ctx} />}
        {page === 'sales' && <FinancePage restaurants={data.restaurants} />}
        {page === 'settings' && <SettingsPage {...ctx} />}
        {page === 'menu' && (() => {
          const r = data.restaurants.find((x) => x.id === resto) || data.restaurants[0];
          return r ? <MenuEditor key={r.id} role="super" restaurantId={r.id} restaurantName={r.name} /> : <p className="sa-empty">Kreye yon restoran anvan.</p>;
        })()}
      </main>

      {modal && <Modal modal={modal} {...ctx} close={() => setModal(null)} />}
      {toast && <div className="sa-toast" role="status">{toast}</div>}
    </div>
  );
}

function Stats({ items }) {
  return (
    <section className="sa-stats">
      {items.map((s) => (
        <div key={s.label}>
          <span>{s.dot && <i className={`dot ${s.dot}`} />}{s.label}</span>
          <strong>{s.value}</strong>
        </div>
      ))}
    </section>
  );
}

function kioskFigures(k, orders) {
  const mine = orders.filter((o) => (o.kioskId || (o.restaurantId ? null : 'kiosk-1')) === k.id && o.status !== 'unpaid');
  return { count: mine.length, sales: mine.reduce((s, o) => s + o.total, 0) };
}

function KiosksPage({ data, orders, ordersToday, inResto, refresh, say, setModal }) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [menuFor, setMenuFor] = useState(null);
  const list = data.kiosks.filter((k) => inResto(k.restaurantId));
  const shown = list.filter((k) => (filter === 'all' || kioskState(k).id === filter)
    && (!q || `${k.label} ${k.ref} ${k.place}`.toLowerCase().includes(q.toLowerCase())));
  const [selId, setSelId] = useState(null);
  const sel = shown.find((k) => k.id === selId) || shown[0] || null;
  const online = list.filter((k) => kioskState(k).id === 'online').length;

  const act = async (k, a) => {
    setMenuFor(null);
    if (a === 'edit') setModal({ type: 'kiosk', kiosk: k });
    if (a === 'code') { const c = await api.newKioskCode(k.id); refresh(); setModal({ type: 'code', kiosk: { ...k, code: c } }); }
    if (a === 'show') setModal({ type: 'code', kiosk: k });
    if (a === 'toggle') { await api.updateKiosk(k.id, { status: k.status === 'disabled' ? 'active' : 'disabled' }); refresh(); say(k.status === 'disabled' ? `${k.label} reaktive.` : `${k.label} dezaktive.`); }
    if (a === 'restart') { await api.restartKiosk(k.id); refresh(); say(`Siy relanse voye bay ${k.label}.`); }
    if (a === 'delete') setModal({ type: 'delete', kiosk: k });
  };

  return (
    <>
      <Stats items={[
        { label: 'Tout kiosk', value: String(list.length).padStart(2, '0') },
        { label: 'Online', value: String(online).padStart(2, '0'), dot: 'on' },
        { label: 'Offline', value: String(list.length - online).padStart(2, '0'), dot: 'off' },
        { label: 'Kòmann jodi a', value: fmtNum(ordersToday.length) },
      ]} />
      <div className="sa-split">
        <section className="sa-devices">
          <div className="sa-toolbar">
            <h2>Aparèy</h2>
            <label className="sa-search"><IcSearch size={20} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chèche yon kiosk" /></label>
            <label className="sa-select">
              <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Estati">
                <option value="all">Tout estati</option>
                <option value="online">Online</option>
                <option value="offline">Offline</option>
                <option value="pending">An atant</option>
                <option value="disabled">Dezaktive</option>
              </select>
              <IcChevron size={18} />
            </label>
          </div>
          <div className="sa-table-head"><span>Kiosk</span><span>Estati</span><span>Kòmann</span><span>Lavant (HTG)</span><span>Dènye aktivite</span><span /></div>
          <div className="sa-rows">
            {shown.map((k) => {
              const st = kioskState(k);
              const f = kioskFigures(k, orders);
              return (
                <div key={k.id} className={`sa-row ${sel?.id === k.id ? 'on' : ''}`} onClick={() => setSelId(k.id)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') setSelId(k.id); }}>
                  <div className="sa-kiosk-cell">
                    <span className="sa-thumb"><KioskDevice off={st.id === 'disabled'} /></span>
                    <span className="sa-kiosk-text">
                      <strong>{k.label}</strong>
                      <small>ID: {k.ref}</small>
                      <em><IcPin size={16} />{k.place}{data.restaurants.length > 1 && ` · ${data.restaurants.find((r) => r.id === k.restaurantId)?.name}`}</em>
                    </span>
                  </div>
                  <span className={`sa-st ${st.id}`}><i className={`dot ${st.id}`} />{st.label}</span>
                  <span className="sa-num">{f.count}</span>
                  <span className="sa-num">{fmtNum(f.sales)} HTG</span>
                  <span>{k.status === 'pending' ? 'Poko konekte' : ago(k.lastSeen)}</span>
                  <span className="sa-more-wrap">
                    <button type="button" className="sa-more" aria-label={`Aksyon pou ${k.label}`} onClick={(e) => { e.stopPropagation(); setMenuFor(menuFor === k.id ? null : k.id); }}><IcDots /></button>
                    {menuFor === k.id && (
                      <div className="sa-pop right" onClick={(e) => e.stopPropagation()} role="menu">
                        <button type="button" onClick={() => act(k, 'edit')}>Modifye</button>
                        <button type="button" onClick={() => act(k, 'show')}>Wè kòd koneksyon</button>
                        <button type="button" onClick={() => act(k, 'code')}>Nouvo kòd koneksyon</button>
                        <button type="button" onClick={() => act(k, 'toggle')}>{k.status === 'disabled' ? 'Reaktive' : 'Dezaktive'}</button>
                        <button type="button" className="danger" onClick={() => act(k, 'delete')}>Efase</button>
                      </div>
                    )}
                  </span>
                </div>
              );
            })}
            {shown.length === 0 && <p className="sa-empty">Pa gen kiosk ki koresponn.</p>}
          </div>
        </section>

        {sel && (() => {
          const st = kioskState(sel);
          const r = data.restaurants.find((x) => x.id === sel.restaurantId);
          return (
            <aside className="sa-detail">
              <div className="sa-detail-head">
                <div><h2>{sel.label}</h2><small>ID: {sel.ref}</small></div>
                <span className={`sa-st ${st.id}`}><i className={`dot ${st.id}`} />{st.label}</span>
              </div>
              <div className="sa-photo"><KioskDevice off={st.id === 'disabled'} /></div>
              <dl className="sa-info">
                <div><dt><IcStore size={20} />Restoran</dt><dd>{r?.name}</dd></div>
                <div><dt><IcBag size={20} />Mòd sèvis</dt><dd>Sou plas / Pou pote ale</dd></div>
                <div><dt><IcCard size={20} />Peman</dt><dd>MonCash, NatCash, Kat, Kach</dd></div>
                <div><dt><IcGlobe size={20} />Lang</dt><dd>Kreyòl, Français, English</dd></div>
                <div><dt><IcLayers size={20} />Vèsyon</dt><dd>{sel.version}</dd></div>
                <div><dt><IcSync size={20} />Senkronizasyon</dt><dd>{sel.status === 'pending' ? 'Poko konekte' : ago(sel.lastSeen)}</dd></div>
                <div><dt><IcKey size={20} />Kòd koneksyon</dt><dd className="code">{sel.code.replace(/(\d{3})/, '$1 ')}</dd></div>
              </dl>
              <div className="sa-actions">
                <button type="button" className="sa-dark" onClick={() => act(sel, 'edit')}><IcGear size={18} />Modifye paramèt</button>
                <button type="button" className="sa-outline" onClick={() => act(sel, 'restart')}><IcSync size={18} />Relanse kiosk</button>
                <button type="button" className="sa-danger" onClick={() => act(sel, 'toggle')}>{sel.status === 'disabled' ? 'Reaktive' : 'Dezaktive'}</button>
              </div>
            </aside>
          );
        })()}
      </div>
    </>
  );
}

function Table({ head, rows, empty }) {
  return (
    <div className="sa-card sa-table-wrap">
      <table className="sa-table">
        <thead><tr>{head.map((h, i) => <th key={i} className={h.num ? 'num' : ''}>{h.label}</th>)}</tr></thead>
        <tbody>
          {rows}
          {(!rows || rows.length === 0) && <tr><td colSpan={head.length} className="sa-empty">{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function DashboardPage({ data, ordersToday, inResto, setPage }) {
  const kiosks = data.kiosks.filter((k) => inResto(k.restaurantId));
  const online = kiosks.filter((k) => kioskState(k).id === 'online').length;
  const restOf = (o) => data.restaurants.find((r) => r.id === (o.restaurantId || 'resto-demo'));
  const paid = ordersToday.filter((o) => o.status !== 'unpaid' && o.status !== 'cancelled');
  const t = sumOrders(paid, restOf);
  const perResto = data.restaurants.filter((r) => inResto(r.id)).map((r) => ({ r, s: sumOrders(paid.filter((o) => (o.restaurantId || 'resto-demo') === r.id), restOf) }));
  return (
    <>
      <Stats items={[
        { label: 'Lavant jodi a (HTG)', value: fmtNum(t.total) },
        { label: 'Komisyon D-eat (HTG)', value: fmtNum(t.commission), dot: 'on' },
        { label: 'Lòt komisyon (HTG)', value: fmtNum(t.fee) },
        { label: 'Net pou restoran yo (HTG)', value: fmtNum(t.net) },
      ]} />
      <div className="sa-grid3">
        <button type="button" className="sa-card sa-tile" onClick={() => setPage('kiosks')}><IcKiosk size={26} /><strong>{online}/{kiosks.length} kiosk online</strong><span>{kiosks.filter((k) => k.status === 'pending').length} ap tann koneksyon</span></button>
        <button type="button" className="sa-card sa-tile" onClick={() => setPage('orders')}><IcBag size={26} /><strong>{t.count} kòmann peye jodi a</strong><span>{ordersToday.length - paid.length} ap tann kach</span></button>
        <button type="button" className="sa-card sa-tile" onClick={() => setPage('customers')}><IcUser size={26} /><strong>{data.customers.length} kliyan</strong><span>{fmtNum(data.customers.reduce((s, c) => s + c.points, 0))} pwen an sikilasyon</span></button>
      </div>
      <Table
        head={[{ label: 'Restoran' }, { label: 'Komisyon' }, { label: 'Kòmann', num: true }, { label: 'Lavant', num: true }, { label: 'Komisyon D-eat', num: true }, { label: 'Lòt komisyon', num: true }, { label: 'Net restoran', num: true }]}
        empty="Pa gen restoran."
        rows={perResto.map(({ r, s }) => (
          <tr key={r.id}>
            <td><strong>{r.name}</strong></td>
            <td>{Number(r.commissionPct || 0)}%</td>
            <td className="num">{s.count}</td>
            <td className="num">{formatHTG(s.total)}</td>
            <td className="num sa-com"><strong>{formatHTG(s.commission)}</strong></td>
            <td className="num">{formatHTG(s.fee)}</td>
            <td className="num">{formatHTG(s.net)}</td>
          </tr>
        ))}
      />
    </>
  );
}

function OrdersPage({ ordersToday, data, compact }) {
  const restOf = (o) => data.restaurants.find((r) => r.id === (o.restaurantId || 'resto-demo'));
  const list = [...ordersToday].sort((a, b) => b.createdAt - a.createdAt).slice(0, compact ? 6 : 200);
  const label = { unpaid: 'Ap tann kach', new: 'Nouvo', preparing: 'Nan kizin', ready: 'Pare', done: 'Remèt' };
  return (
    <Table
      head={[{ label: 'Kòmann' }, { label: 'Lè' }, { label: 'Restoran' }, { label: 'Kiosk' }, { label: 'Kliyan' }, { label: 'Peman' }, { label: 'Estati' }, { label: 'Total', num: true }, { label: 'Komisyon D-eat', num: true }, { label: 'Lòt komisyon', num: true }]}
      empty="Pa gen kòmann jodi a."
      rows={list.map((o) => {
        const d = new Date(o.createdAt);
        const k = data.kiosks.find((x) => x.id === (o.kioskId || 'kiosk-1'));
        return (
          <tr key={o.id}>
            <td><strong>{o.number}</strong></td>
            <td>{String(d.getHours()).padStart(2, '0')}:{String(d.getMinutes()).padStart(2, '0')}</td>
            <td>{data.restaurants.find((r) => r.id === (o.restaurantId || 'resto-demo'))?.name}</td>
            <td>{k?.label || '—'}</td>
            <td>{o.customerName}</td>
            <td>{{ moncash: 'MonCash', natcash: 'NatCash', card: 'Kat', cash: 'Kach' }[o.payment?.method]}</td>
            <td><span className={`sa-chip s-${o.status}`}>{label[o.status]}</span></td>
            <td className="num"><strong>{formatHTG(o.total)}</strong></td>
            <td className="num sa-com">{formatHTG(splitOrder(o, restOf(o)).commission)}</td>
            <td className="num">{formatHTG(splitOrder(o, restOf(o)).fee)}</td>
          </tr>
        );
      })}
    />
  );
}

function RestaurantsPage({ data, inResto, refresh, say, setModal, openMenu }) {
  return (
    <Table
      head={[{ label: 'Restoran' }, { label: 'Zòn' }, { label: 'Telefòn' }, { label: 'Komisyon D-eat', num: true }, { label: 'Kiosk', num: true }, { label: 'Machann', num: true }, { label: 'Estati' }, { label: '' }]}
      empty="Pa gen restoran."
      rows={data.restaurants.filter((r) => inResto(r.id)).map((r) => (
        <tr key={r.id}>
          <td><strong>{r.name}</strong></td>
          <td>{r.zone}</td>
          <td>{fmtPhone(r.phone)}</td>
          <td className="num"><strong>{Number(r.commissionPct || 0)}%</strong></td>
          <td className="num">{data.kiosks.filter((k) => k.restaurantId === r.id).length}</td>
          <td className="num">{data.merchants.filter((m) => m.restaurantId === r.id).length}</td>
          <td><span className={`sa-chip ${r.active ? 's-ok' : 's-off'}`}>{r.active ? 'Aktif' : 'Sispann'}</span></td>
          <td className="sa-td-actions">
            <button type="button" onClick={() => openMenu(r.id)}>Meni</button>
            <button type="button" onClick={() => setModal({ type: 'restaurant', restaurant: r })}>Paramèt</button>
            <button type="button" onClick={async () => { await api.updateRestaurant(r.id, { active: !r.active }); refresh(); say(r.active ? `${r.name} sispann.` : `${r.name} aktive.`); }}>{r.active ? 'Sispann' : 'Aktive'}</button>
          </td>
        </tr>
      ))}
    />
  );
}

function MerchantsPage({ data, inResto, refresh, say, setModal }) {
  return (
    <Table
      head={[{ label: 'Non' }, { label: 'Telefòn (login)' }, { label: 'Restoran' }, { label: 'Wòl' }, { label: 'Estati' }, { label: '' }]}
      empty="Pa gen kont machann."
      rows={data.merchants.filter((m) => inResto(m.restaurantId)).map((m) => (
        <tr key={m.id}>
          <td><strong>{m.name}</strong></td>
          <td>{fmtPhone(m.phone)}</td>
          <td>{data.restaurants.find((r) => r.id === m.restaurantId)?.name}</td>
          <td>{m.role === 'owner' ? 'Pwopriyetè' : 'Kesye'}</td>
          <td><span className={`sa-chip ${m.active ? 's-ok' : 's-off'}`}>{m.active ? 'Aktif' : 'Dezaktive'}</span></td>
          <td className="sa-td-actions">
            <button type="button" onClick={async () => { const pin = await api.resetMerchantPin(m.id); refresh(); setModal({ type: 'pin', merchant: { ...m, pin } }); }}>Nouvo PIN</button>
            <button type="button" onClick={async () => { await api.updateMerchant(m.id, { active: !m.active }); refresh(); say(m.active ? `Kont ${m.name} dezaktive.` : `Kont ${m.name} reaktive.`); }}>{m.active ? 'Dezaktive' : 'Reaktive'}</button>
          </td>
        </tr>
      ))}
    />
  );
}

function CustomersPage({ data }) {
  const [q, setQ] = useState('');
  const list = data.customers.filter((c) => !q || `${c.name} ${c.phone}`.toLowerCase().includes(q.toLowerCase().replace(/\s/g, '')));
  return (
    <>
      <div className="sa-toolbar flat">
        <p className="sa-intro">Kliyan yo kreye kont yo poukont yo sou kiosk la ak nimewo telefòn yo ak yon kòd SMS. Yo ranmase 1 pwen pou chak 50 HTG.</p>
        <label className="sa-search"><IcSearch size={20} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chèche non oswa telefòn" /></label>
      </div>
      <Table
        head={[{ label: 'Kliyan' }, { label: 'Telefòn' }, { label: 'Kòmann', num: true }, { label: 'Pwen', num: true }, { label: 'Enskri' }]}
        empty="Pa gen kliyan."
        rows={list.map((c) => (
          <tr key={c.id}>
            <td><strong>{c.name}</strong></td>
            <td>{fmtPhone(c.phone)}</td>
            <td className="num">{c.orders}</td>
            <td className="num"><strong className="sa-points">★ {c.points}</strong></td>
            <td>{new Date(c.createdAt).toLocaleDateString('fr-FR')}</td>
          </tr>
        ))}
      />
    </>
  );
}

function SettingsPage({ refresh, say }) {
  return (
    <div className="sa-grid3">
      <div className="sa-card sa-box">
        <span className="sa-box-label">Lyen yo</span>
        <a href={import.meta.env.VITE_KIOSK_URL || './'} target="_blank" rel="noopener">Kiosk kliyan an</a>
        <a href={import.meta.env.VITE_MERCHANT_URL || './machann.html'} target="_blank" rel="noopener">Espas machann</a>
      </div>
      <div className="sa-card sa-box">
        <span className="sa-box-label">Sekirite</span>
        <p>{LIVE ? 'Konekte ak API D-eat la. Modpas ak PIN yo chifre (bcrypt), sesyon yo ekspire otomatikman, epi kiosk yo itilize jeton pa yo.' : 'Vèsyon demo: done yo sere sèlman nan navigatè sa a.'}</p>
      </div>
      {!LIVE && <div className="sa-card sa-box">
        <span className="sa-box-label">Demo</span>
        <p>Remete restoran, kiosk, machann ak kliyan egzanp yo.</p>
        <button type="button" className="sa-outline" onClick={async () => { await api.resetDemo(); refresh(); say('Done demo yo remete.'); }}><IcSync size={18} />Remete done demo yo</button>
      </div>}
    </div>
  );
}

function ModalShell({ title, children, close }) {
  return (
    <div className="sa-overlay" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="sa-modal" role="dialog" aria-modal="true">
        <button type="button" className="sa-x" aria-label="Fèmen" onClick={close}><IcX size={20} /></button>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

function CodeCard({ kiosk }) {
  return (
    <div className="sa-code-card">
      <KioskDevice />
      <div>
        <span>Kòd koneksyon · {kiosk.label}</span>
        <strong>{kiosk.code.replace(/(\d{3})/, '$1 ')}</strong>
        <p>Sou tablèt kiosk la, louvri lyen kiosk la epi antre kòd sa a. Tablèt la ap konekte ak restoran an otomatikman.</p>
      </div>
    </div>
  );
}

function Modal({ modal, data, close, refresh, say }) {
  const editing = modal.kiosk && modal.type === 'kiosk' ? modal.kiosk : null;
  const [form, setForm] = useState(() => {
    if (modal.type === 'kiosk') return { restaurantId: editing?.restaurantId || data.restaurants[0]?.id, label: editing?.label || `Kiosk ${String(data.kiosks.length + 1).padStart(2, '0')}`, place: editing?.place || '' };
    if (modal.type === 'restaurant') { const r = modal.restaurant || {}; const fe = r.fees || {}; const cr = r.channelRates || {}; const co = r.collectors || {}; return { name: r.name || '', zone: r.zone || '', phone: r.phone || '', commissionPct: String(r.commissionPct ?? ''), moncash: String(fe.moncash ?? ''), natcash: String(fe.natcash ?? ''), card: String(fe.card ?? ''), cash: String(fe.cash ?? ''), rKiosk: cr.kiosk == null ? '' : String(cr.kiosk), rApp: cr.app == null ? '' : String(cr.app), rOther: cr.other == null ? '' : String(cr.other), cCash: co.cash || 'merchant', cMoncash: co.moncash || 'deat', cNatcash: co.natcash || 'deat', cCard: co.card || 'deat', restrictDirect: r.restrictDirect !== false, minWithdrawal: String(r.minWithdrawal ?? 500) }; }
    if (modal.type === 'merchant') return { restaurantId: data.restaurants[0]?.id, name: '', phone: '', role: 'owner' };
    return {};
  });
  const [result, setResult] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));


  if (modal.type === 'code') return <ModalShell close={close} title="Konekte kiosk la"><CodeCard kiosk={modal.kiosk} /><button type="button" className="sa-dark wide" onClick={close}>Fèmen</button></ModalShell>;

  if (modal.type === 'pin') {
    return (
      <ModalShell close={close} title="Nouvo PIN">
        <div className="sa-code-card plain"><div><span>{modal.merchant.name} · {fmtPhone(modal.merchant.phone)}</span><strong>{modal.merchant.pin}</strong><p>Bay machann nan PIN sa a. L ap konekte sou espas machann nan ak nimewo telefòn li ak PIN sa a.</p></div></div>
        <button type="button" className="sa-dark wide" onClick={close}>Fèmen</button>
      </ModalShell>
    );
  }

  if (modal.type === 'delete') {
    return (
      <ModalShell close={close} title={`Efase ${modal.kiosk.label}?`}>
        <p className="sa-modal-text">Tablèt la ap dekonekte e l ap bezwen yon nouvo kòd pou l rekonekte. Ou pa ka defèt aksyon sa a.</p>
        <div className="sa-modal-actions">
          <button type="button" className="sa-outline" onClick={close}>Anile</button>
          <button type="button" className="sa-red" onClick={async () => { await api.removeKiosk(modal.kiosk.id); refresh(); close(); say(`${modal.kiosk.label} efase.`); }}>Efase kiosk la</button>
        </div>
      </ModalShell>
    );
  }

  if (modal.type === 'kiosk') {
    if (result) return <ModalShell close={close} title="Kiosk la kreye"><CodeCard kiosk={result} /><button type="button" className="sa-dark wide" onClick={close}>Fini</button></ModalShell>;
    const ok = form.restaurantId && form.label.trim() && form.place.trim();
    return (
      <ModalShell close={close} title={editing ? `Modifye ${editing.label}` : 'Nouvo kiosk'}>
        <label className="sa-field"><span>Restoran</span><select value={form.restaurantId} onChange={set('restaurantId')}>{data.restaurants.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.zone}</option>)}</select></label>
        <div className="sa-field-row">
          <label className="sa-field"><span>Non kiosk la</span><input value={form.label} onChange={set('label')} placeholder="Kiosk 01" /></label>
          <label className="sa-field"><span>Kote li ye</span><input value={form.place} onChange={set('place')} placeholder="Antre prensipal" /></label>
        </div>
        <button type="button" className="sa-primary wide" disabled={!ok} onClick={async () => {
          if (editing) { await api.updateKiosk(editing.id, { restaurantId: form.restaurantId, label: form.label.trim(), place: form.place.trim() }); refresh(); close(); say('Paramèt kiosk la anrejistre.'); }
          else { const k = await api.addKiosk(form); refresh(); setResult(k); }
        }}>{editing ? 'Anrejistre' : 'Kreye kiosk la'}</button>
      </ModalShell>
    );
  }

  if (modal.type === 'restaurant') {
    const ok = form.name.trim() && form.zone.trim();
    return (
      <ModalShell close={close} title={modal.restaurant ? `Modifye ${modal.restaurant.name}` : 'Nouvo restoran'}>
        <label className="sa-field"><span>Non restoran an</span><input value={form.name} onChange={set('name')} placeholder="Restoran Lakay" /></label>
        <div className="sa-field-row">
          <label className="sa-field"><span>Zòn</span><input value={form.zone} onChange={set('zone')} placeholder="Pétion-Ville" /></label>
          <label className="sa-field"><span>Telefòn</span><input value={form.phone} onChange={set('phone')} placeholder="3700 0000" inputMode="tel" /></label>
        </div>
        <div className="sa-fee-box">
          <label className="sa-field big"><span>Komisyon D-eat (%)</span><input value={form.commissionPct} onChange={set('commissionPct')} placeholder="10" inputMode="decimal" /></label>
          <div className="sa-fee-grid">
            <span className="sa-fee-title">Lòt komisyon: frè sou chak metòd peman (%)</span>
            {[['moncash', 'MonCash'], ['natcash', 'NatCash'], ['card', 'Kat'], ['cash', 'Kach']].map(([k, l]) => (
              <label key={k} className="sa-field"><span>{l}</span><input value={form[k]} onChange={set(k)} placeholder="0" inputMode="decimal" /></label>
            ))}
          </div>
          <span className="sa-fee-title">Komisyon pa kanal lavant (%) · kite vid pou itilize pousantaj jeneral la</span>
          <div className="sa-fee-grid three">
            {[['rKiosk', 'Kiosk'], ['rApp', 'App D-eat'], ['rOther', 'Lòt kanal']].map(([k, l]) => (
              <label key={k} className="sa-field"><span>{l}</span><input value={form[k]} onChange={set(k)} placeholder={form.commissionPct || '0'} inputMode="decimal" /></label>
            ))}
          </div>
          <span className="sa-fee-title">Kiyès ki resevwa lajan an pou chak metòd</span>
          <div className="sa-fee-grid">
            {[['cCash', 'Kach'], ['cMoncash', 'MonCash'], ['cNatcash', 'NatCash'], ['cCard', 'Kat']].map(([k, l]) => (
              <label key={k} className="sa-field"><span>{l}</span>
                <select value={form[k]} onChange={set(k)}><option value="deat">D-eat</option><option value="merchant">Machann</option></select>
              </label>
            ))}
          </div>
          <div className="sa-fee-grid three">
            <label className="sa-field"><span>Retrè minimòm (HTG)</span><input value={form.minWithdrawal} onChange={set('minWithdrawal')} inputMode="numeric" /></label>
            <label className="sa-check"><input type="checkbox" checked={form.restrictDirect} onChange={(e) => setForm((f) => ({ ...f, restrictDirect: e.target.checked }))} />Bloke peman dirèk machann lè limit kredi a rive</label>
          </div>
          <p className="sa-fee-hint">Egzanp: yon kòmand 1 000 HTG ak {Number(form.commissionPct) || 0}% komisyon → D-eat jwenn {fmtNum(1000 * (Number(form.commissionPct) || 0) / 100)} HTG.</p>
        </div>
        <button type="button" className="sa-primary wide" disabled={!ok} onClick={async () => {
          const num = (v) => Math.max(0, Math.min(100, Number(String(v).replace(',', '.')) || 0));
          const opt = (v) => (String(v).trim() === '' ? null : num(v));
          const payload = { name: form.name.trim(), zone: form.zone.trim(), phone: form.phone.replace(/\D/g, ''), commissionPct: num(form.commissionPct), fees: { moncash: num(form.moncash), natcash: num(form.natcash), card: num(form.card), cash: num(form.cash) },
            channelRates: { kiosk: opt(form.rKiosk), app: opt(form.rApp), other: opt(form.rOther) }, collectors: { cash: form.cCash, moncash: form.cMoncash, natcash: form.cNatcash, card: form.cCard },
            restrictDirect: form.restrictDirect, minWithdrawal: Math.max(0, Math.round(Number(form.minWithdrawal) || 0)) };
          if (modal.restaurant) await api.updateRestaurant(modal.restaurant.id, payload);
          else await api.addRestaurant(payload);
          refresh(); close(); say('Restoran an anrejistre.');
        }}>Anrejistre</button>
      </ModalShell>
    );
  }

  if (modal.type === 'merchant') {
    if (result) return <ModalShell close={close} title="Kont machann kreye"><div className="sa-code-card plain"><div><span>{result.name} · {fmtPhone(result.phone)}</span><strong>{result.pin}</strong><p>Se PIN pou l konekte. Machann nan antre sou espas machann nan ak telefòn li ak PIN sa a.</p></div></div><button type="button" className="sa-dark wide" onClick={close}>Fini</button></ModalShell>;
    const phoneOk = form.phone.replace(/\D/g, '').length === 8;
    const taken = data.merchants.some((m) => m.phone === form.phone.replace(/\D/g, ''));
    const ok = form.restaurantId && form.name.trim() && phoneOk && !taken;
    return (
      <ModalShell close={close} title="Nouvo machann">
        <label className="sa-field"><span>Restoran</span><select value={form.restaurantId} onChange={set('restaurantId')}>{data.restaurants.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.zone}</option>)}</select></label>
        <div className="sa-field-row">
          <label className="sa-field"><span>Non konplè</span><input value={form.name} onChange={set('name')} placeholder="Jean Pierre" /></label>
          <label className="sa-field"><span>Telefòn (8 chif)</span><input value={form.phone} onChange={set('phone')} placeholder="3700 0000" inputMode="tel" /></label>
        </div>
        {taken && <p className="sa-error">Gen yon kont ki deja itilize telefòn sa a.</p>}
        <div className="sa-field"><span>Wòl</span>
          <div className="sa-seg">
            <button type="button" className={form.role === 'owner' ? 'on' : ''} onClick={() => setForm((f) => ({ ...f, role: 'owner' }))}>Pwopriyetè</button>
            <button type="button" className={form.role === 'cashier' ? 'on' : ''} onClick={() => setForm((f) => ({ ...f, role: 'cashier' }))}>Kesye</button>
          </div>
        </div>
        <button type="button" className="sa-primary wide" disabled={!ok} onClick={async () => { try { const m = await api.addMerchant(form); refresh(); setResult(m); } catch (e) { say(e.message); } }}>Kreye kont lan</button>
      </ModalShell>
    );
  }
  return null;
}

function SuperLogin({ onDone }) {
  const [setupMode, setSetupMode] = useState(false);
  useEffect(() => { api.needsSetup().then(setSetupMode); }, []);
  return setupMode ? <SuperSetup onDone={onDone} /> : <SuperLoginForm onDone={onDone} />;
}

// Premye fwa: kreye kont super admin nan ak kòd konfigirasyon ki nan log sèvè a.
function SuperSetup({ onDone }) {
  const [f, setF] = useState({ code: '', name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setError(''); };
  const submit = async (e) => {
    e.preventDefault();
    if (f.password.length < 10) return setError('Modpas la dwe gen omwen 10 karaktè.');
    if (f.password !== f.confirm) return setError('De modpas yo pa menm.');
    const r = await api.setup({ code: f.code, name: f.name, email: f.email, password: f.password });
    if (!r.ok) return setError(r.error);
    return onDone();
  };
  return (
    <div className="auth">
      <section className="auth-side">
        <img className="auth-logo" src={logo} alt="D-eat Food and Grocery" />
        <div>
          <h1>Premye <em>konfigirasyon</em></h1>
          <p>Kreye kont Super Admin nan. Se sèl fwa paj sa a parèt: apre sa, se ak imèl ak modpas sa a w ap konekte.</p>
        </div>
        <small>Kòd konfigirasyon an parèt nan log sèvè a lè l demare.</small>
      </section>
      <form className="auth-main" onSubmit={submit}>
        <h2>Kreye kont lan</h2>
        <span className="auth-label">Kòd konfigirasyon</span>
        <input className="auth-input" value={f.code} onChange={set('code')} placeholder="A1B2C3D4" autoComplete="off" />
        <span className="auth-label">Non</span>
        <input className="auth-input" value={f.name} onChange={set('name')} placeholder="Non ou" />
        <span className="auth-label">Imèl</span>
        <input className="auth-input" type="email" autoComplete="username" value={f.email} onChange={set('email')} placeholder="non@d-eat.ht" />
        <span className="auth-label">Modpas (omwen 10 karaktè)</span>
        <input className="auth-input" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} />
        <input className="auth-input" type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} placeholder="Konfime modpas la" />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="auth-submit" disabled={!f.code || !f.email || !f.password}>Kreye kont Super Admin nan</button>
      </form>
    </div>
  );
}

function SuperLoginForm({ onDone }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    const r = await api.login(email, password);
    if (!r.ok) return setError(r.error);
    return onDone();
  };
  return (
    <div className="auth">
      <section className="auth-side">
        <img className="auth-logo" src={logo} alt="D-eat Food and Grocery" />
        <div>
          <h1>Super <em>Admin</em></h1>
          <p>Kreye restoran, kiosk ak kont machann yo. Swiv tout kiosk D-eat yo an dirèk.</p>
        </div>
        <small>Aksè sa a rezève pou ekip D-eat la sèlman.</small>
      </section>
      <form className="auth-main" onSubmit={submit}>
        <h2>Konekte</h2>
        <span className="auth-label">Imèl</span>
        <input className="auth-input" type="email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} placeholder="non@d-eat.ht" />
        <span className="auth-label">Modpas</span>
        <input className="auth-input" type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} placeholder="••••••••" />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="auth-submit" disabled={!email || !password}>Antre</button>
        {!LIVE && <small className="auth-demo">Demo: admin@d-eat.ht · deat2026</small>}
      </form>
    </div>
  );
}

