import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as connector from '../services/connector.js';
import * as bus from '../services/orderBus.js';
import logo from '../assets/logo-deat.png';
import { illustrationFor, shortDesc } from './illustrations.js';

// ── Ikòn ─────────────────────────────────────────────
const sv = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
const I = ({ size = 22, w = 2, children }) => <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth={w} {...sv}>{children}</svg>;
const IcSearch = (p) => <I {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></I>;
const IcHeart = ({ size = 18, filled }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>;
const IcPlus = (p) => <I {...p}><path d="M12 5v14M5 12h14" /></I>;
const IcMinus = (p) => <I {...p}><path d="M5 12h14" /></I>;
const IcX = (p) => <I {...p}><path d="M6 6l12 12M18 6L6 18" /></I>;
const IcWifi = (p) => <I {...p}><path d="M2 9a15 15 0 0 1 20 0" /><path d="M5 12.5a10 10 0 0 1 14 0" /><path d="M8.5 16a5 5 0 0 1 7 0" /><path d="M12 19.5h.01" /></I>;
const IcGear = (p) => <I {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></I>;
const IcBell = (p) => <I {...p}><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></I>;
const IcUser = (p) => <I {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></I>;
const IcWallet = (p) => <I {...p}><path d="M4 7a2 2 0 0 1 2-2h11v4" /><rect x="3" y="8" width="18" height="12" rx="2.5" /><path d="M16 14h2" /></I>;
const IcHome = (p) => <I {...p}><path d="M4 11l8-7 8 7" /><path d="M6 10v10h12V10" /></I>;
const IcClock = (p) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></I>;
const IcStar = ({ size = 14 }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill="currentColor" /></svg>;
const IcBack = (p) => <I {...p}><path d="M15 5l-7 7 7 7" /></I>;
const IcCheck = (p) => <I {...p}><path d="M5 12.5l4.5 4.5L19 7" /></I>;

const METHODS = [
  { id: 'moncash', label: 'MonCash' },
  { id: 'natcash', label: 'NatCash' },
  { id: 'card', label: 'Kat' },
  { id: 'cash', label: 'Kach' },
];
const METHOD_LABEL = { moncash: 'MonCash', natcash: 'NatCash', card: 'Kat debi', cash: 'Kach nan kès la' };
const ADMIN_CODE = '482913';
const MONTHS = ['janv.', 'fevr.', 'mas', 'avr.', 'me', 'jen', 'jiy.', 'out', 'sept.', 'okt.', 'nov.', 'des.'];
const DAYS = ['dimanch', 'lendi', 'madi', 'mèkredi', 'jedi', 'vandredi', 'samdi'];
const fmt = (n) => Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ');

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 10000); return () => clearInterval(id); }, []);
  return now;
}

export default function KioskV2() {
  const [restaurant, setRestaurant] = useState(null);
  const [menu, setMenu] = useState(null);
  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [favs, setFavs] = useState(() => new Set());
  const [favOnly, setFavOnly] = useState(false);
  const [cart, setCart] = useState([]);
  const [method, setMethod] = useState('moncash');
  const [detail, setDetail] = useState(null);
  const [checkout, setCheckout] = useState(null);
  const [toast, setToast] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [paused, setPaused] = useState(bus.isPaused());
  const [nextNumber, setNextNumber] = useState(bus.peekOrderNumber());
  const now = useClock();
  const searchRef = useRef(null);

  useEffect(() => {
    connector.getRestaurant().then(setRestaurant);
    connector.getMenu().then(setMenu);
    return bus.subscribe((t) => {
      if (t === 'menu') connector.getMenu().then(setMenu);
      if (t === 'pause') setPaused(bus.isPaused());
      if (t === 'orders') setNextNumber(bus.peekOrderNumber());
    });
  }, []);

  useEffect(() => { if (searchOpen) searchRef.current?.focus(); }, [searchOpen]);

  const say = useCallback((text) => {
    setToast(text);
    clearTimeout(say.t);
    say.t = setTimeout(() => setToast(null), 2600);
  }, []);

  const reset = useCallback(() => {
    setCart([]); setCheckout(null); setDetail(null); setCat('all'); setQuery(''); setSearchOpen(false); setFavOnly(false); setMethod('moncash');
  }, []);

  useEffect(() => { if (paused) reset(); }, [paused, reset]);

  const categories = menu?.categories.filter((c) => menu.items.some((i) => i.categoryId === c.id)) || [];
  const visible = useMemo(() => {
    if (!menu) return [];
    const q = query.trim().toLowerCase();
    return menu.items.filter((i) => (cat === 'all' || i.categoryId === cat)
      && (!favOnly || favs.has(i.id))
      && (!q || i.name.toLowerCase().includes(q) || (shortDesc[i.id] || '').toLowerCase().includes(q)));
  }, [menu, cat, query, favOnly, favs]);

  const heading = favOnly ? 'Favori ou yo' : query ? `Rezilta pou "${query}"` : cat === 'all' ? 'Tout' : categories.find((c) => c.id === cat)?.name;

  const addLine = (item, selections = {}) => {
    const opts = item.options || [];
    const picked = opts.map((o) => o.choices.find((c) => c.id === (selections[o.id] || o.choices[0].id)));
    const unitPrice = item.price + picked.reduce((s, c) => s + (c?.priceDelta || 0), 0);
    const detailText = picked.map((c) => c?.label).filter(Boolean).join(' · ');
    const key = item.id + '|' + picked.map((c) => c?.id).join(',');
    setCart((c) => {
      const found = c.find((l) => l.key === key);
      if (found) return c.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l));
      return [...c, { key, itemId: item.id, name: item.name, unitPrice, qty: 1, detail: detailText, selections, img: illustrationFor(item) }];
    });
  };
  const changeQty = (key, d) => setCart((c) => c.map((l) => (l.key === key ? { ...l, qty: l.qty + d } : l)).filter((l) => l.qty > 0));

  const total = cart.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const count = cart.reduce((s, l) => s + l.qty, 0);
  const points = Math.floor(total / 50);
  const toggleFav = (id) => setFavs((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const dateLine = `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()} · ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  return (
    <div className="k2">
      <div className="k2-left">
        <header className="k2-head">
          <div className="k2-title">
            <img className="k2-logo" src={logo} alt="D-eat Food and Grocery" />
            <h1>Meni <em>D-eat</em></h1>
          </div>
          <p className="k2-hello">Bonjou! <em>Kisa w anvi manje jodi a?</em></p>
        </header>

        <section className="k2-menu" aria-label="Meni">
          <div className="k2-filters">
            <button type="button" className={`k2-round ${searchOpen ? 'on' : ''}`} aria-label="Chèche" onClick={() => { setSearchOpen((v) => !v); if (searchOpen) setQuery(''); }}><IcSearch size={20} /></button>
            <button type="button" className={`k2-round heart ${favOnly ? 'on' : ''}`} aria-label="Favori" aria-pressed={favOnly} onClick={() => setFavOnly((v) => !v)}><IcHeart size={18} filled /></button>
            {searchOpen ? (
              <div className="k2-search">
                <input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chèche yon plat…" aria-label="Chèche yon plat" />
                {query && <button type="button" aria-label="Efase" onClick={() => setQuery('')}><IcX size={16} /></button>}
              </div>
            ) : (
              <div className="k2-pills" role="tablist">
                <button type="button" role="tab" aria-selected={cat === 'all'} className={`k2-pill ${cat === 'all' ? 'on' : ''}`} onClick={() => setCat('all')}>Tout</button>
                {categories.map((c) => (
                  <button type="button" role="tab" key={c.id} aria-selected={cat === c.id} className={`k2-pill ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>{c.name}</button>
                ))}
              </div>
            )}
          </div>

          <h2 className="k2-section">{heading}</h2>

          <div className="k2-grid">
            {visible.map((item) => {
              const img = illustrationFor(item);
              const off = item.available === false;
              return (
                <article key={item.id} className={`k2-item ${off ? 'off' : ''}`}>
                  <button type="button" className="k2-item-tile" onClick={() => (off ? null : item.options?.length ? setDetail(item) : addLine(item))} aria-label={`${item.name}, ${fmt(item.price)} HTG`}>
                    {img ? <img src={img} alt="" loading="lazy" /> : <span className="k2-noimg">{item.name[0]}</span>}
                    <span className="k2-shadow" aria-hidden="true" />
                    {off && <span className="k2-soldout">Fini</span>}
                  </button>
                  <button type="button" className={`k2-fav ${favs.has(item.id) ? 'on' : ''}`} aria-label={`Mete ${item.name} nan favori`} aria-pressed={favs.has(item.id)} onClick={() => toggleFav(item.id)}><IcHeart size={13} filled={favs.has(item.id)} /></button>
                  <h3>{item.name}</h3>
                  <p>{shortDesc[item.id] || item.description}</p>
                  <div className="k2-price-row">
                    <span className="k2-price">{fmt(item.price)} HTG</span>
                    <button type="button" className="k2-add" disabled={off} aria-label={`Ajoute ${item.name}`} onClick={() => (item.options?.length ? setDetail(item) : addLine(item))}><IcPlus size={16} w={2.6} /></button>
                  </div>
                </article>
              );
            })}
            {visible.length === 0 && <p className="k2-empty">Pa gen plat ki koresponn. Eseye yon lòt kategori.</p>}
          </div>
        </section>
      </div>

      <aside className="k2-right">
        <section className="k2-receipt" aria-label="Resi">
          <div className="k2-receipt-head">
            <strong>D-EAT</strong>
            <em>Food &amp; Grocery</em>
            <span>{dateLine}</span>
          </div>
          <dl className="k2-receipt-meta">
            <div><dt>[ Peman ]</dt><dd>{METHOD_LABEL[method]}</dd></div>
            <div><dt>[ Kiosk ]</dt><dd>{restaurant ? `${restaurant.name} · ${restaurant.kioskLabel}` : '…'}</dd></div>
          </dl>
          <div className="k2-dash" />
          <h4>Kòmand</h4>
          {cart.length === 0 ? (
            <p className="k2-receipt-empty">Panye a vid. Peze <b>+</b> sou yon plat pou kòmanse.</p>
          ) : (
            <ul className="k2-lines">
              {cart.map((l) => (
                <li key={l.key}>
                  <span className="k2-line-name">{l.name}{l.detail && <small>{l.detail}</small>}</span>
                  <span className="k2-line-qty">
                    <button type="button" aria-label={`Retire yon ${l.name}`} onClick={() => changeQty(l.key, -1)}><IcMinus size={12} w={2.6} /></button>
                    <b>{l.qty}</b>
                    <button type="button" aria-label={`Ajoute yon ${l.name}`} onClick={() => changeQty(l.key, 1)}><IcPlus size={12} w={2.6} /></button>
                  </span>
                  <span className="k2-line-price">{fmt(l.unitPrice * l.qty)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="k2-invoice" aria-label="Fakti">
          <div className="k2-invoice-top">
            <div>
              <h3>Fakti</h3>
              <p>Kòmand #{nextNumber.replace('K-0', '').replace('K-', '')} · {count} atik</p>
            </div>
            {cart.length > 0 && <span className="k2-status"><IcClock size={15} w={2.4} />An atant</span>}
            {cart.length > 0 && <button type="button" className="k2-close" aria-label="Vide panye a" onClick={() => setCart([])}><IcX size={18} /></button>}
          </div>
          <div className="k2-thumbs">
            {cart.slice(0, 4).map((l) => <span key={l.key} className="k2-thumb">{l.img ? <img src={l.img} alt="" /> : l.name[0]}</span>)}
            {cart.length > 4 && <span className="k2-thumb more">+{cart.length - 4}</span>}
            {cart.length === 0 && <span className="k2-thumb ghost" />}
          </div>
          <div className="k2-invoice-pay">
            <div className="k2-total">
              <span>Total</span>
              <strong><sup>HTG</sup>{fmt(total)}</strong>
            </div>
            <div className="k2-methods">
              <span>Metòd peman</span>
              <div>
                {METHODS.map((m) => (
                  <button type="button" key={m.id} className={method === m.id ? 'on' : ''} aria-pressed={method === m.id} onClick={() => setMethod(m.id)}>{m.label}</button>
                ))}
              </div>
            </div>
          </div>
          <button type="button" className="k2-pay" disabled={!cart.length} onClick={() => setCheckout({ step: 'details', type: 'sou_plas', name: '', table: '' })}>
            {method === 'cash' ? 'Kontinye, m ap peye nan kès la' : 'Peye kounye a'}
          </button>
          <p className="k2-points"><span><IcStar size={15} /></span>Ou ap genyen <b>{points}</b> pwen bonis</p>
        </section>
      </aside>

      <nav className="k2-rail" aria-label="Zouti">
        <span className="k2-clock">{clock}</span>
        <span className="k2-rail-btn live" title="Kiosk la konekte"><IcWifi size={22} /></span>
        <button type="button" className="k2-rail-btn" aria-label="Paramèt" onClick={() => setAdmin(true)}><IcGear size={22} /></button>
        <span className="k2-rail-space" />
        <button type="button" className="k2-rail-btn" aria-label="Rele yon sèvè" onClick={() => say('Nou avèti yon sèvè. L ap vini kounye a.')}><IcBell size={22} /><i className="k2-dot" /></button>
        <button type="button" className="k2-rail-btn" aria-label="Kont D-eat" onClick={() => say('Byento: konekte kont D-eat ou pou w ranmase pwen.')}><IcUser size={22} /></button>
        <span className="k2-rail-points"><IcStar size={12} />{points}</span>
        <button type="button" className="k2-rail-btn" aria-label="D-Pay" onClick={() => say('D-Pay ap disponib byento sou kiosk la.')}><IcWallet size={22} /></button>
        <button type="button" className="k2-rail-btn home" aria-label="Rekòmanse" onClick={() => { reset(); say('Nouvo kòmand.'); }}><IcHome size={22} /></button>
      </nav>

      {detail && <DetailSheet item={detail} onClose={() => setDetail(null)} onAdd={(sel) => { addLine(detail, sel); setDetail(null); }} />}
      {checkout && (
        <Checkout
          state={checkout} setState={setCheckout} cart={cart} total={total} method={method}
          restaurant={restaurant} onDone={reset} onCancel={() => setCheckout(null)}
        />
      )}
      {admin && <AdminGate onClose={() => setAdmin(false)} />}
      {paused && (
        <div className="k2-paused">
          <div><img src={logo} alt="D-eat" /><h2>Kiosk la an poz</h2><p>Tanpri kòmande nan kontwa a. Mèsi!</p></div>
        </div>
      )}
      {toast && <div className="k2-toast" role="status">{toast}</div>}
    </div>
  );
}

function Sheet({ children, onClose, wide }) {
  return (
    <div className="k2-overlay" onClick={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className={`k2-sheet ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true">{children}</div>
    </div>
  );
}

function DetailSheet({ item, onClose, onAdd }) {
  const [sel, setSel] = useState(() => Object.fromEntries((item.options || []).map((o) => [o.id, o.choices[0].id])));
  const price = item.price + (item.options || []).reduce((s, o) => s + (o.choices.find((c) => c.id === sel[o.id])?.priceDelta || 0), 0);
  const img = illustrationFor(item);
  return (
    <Sheet onClose={onClose}>
      <button type="button" className="k2-close abs" aria-label="Fèmen" onClick={onClose}><IcX size={18} /></button>
      <div className="k2-detail">
        <div className="k2-detail-img">{img && <img src={img} alt="" />}<span className="k2-shadow" /></div>
        <div className="k2-detail-body">
          <h2>{item.name}</h2>
          <p>{item.description}</p>
          {(item.options || []).map((o) => (
            <div key={o.id} className="k2-opt">
              <span>{o.label}</span>
              <div>
                {o.choices.map((c) => (
                  <button type="button" key={c.id} className={sel[o.id] === c.id ? 'on' : ''} onClick={() => setSel((s) => ({ ...s, [o.id]: c.id }))}>
                    {c.label}{c.priceDelta ? <small>+{fmt(c.priceDelta)}</small> : null}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <button type="button" className="k2-pay" onClick={() => onAdd(sel)}>Ajoute · {fmt(price)} HTG</button>
        </div>
      </div>
    </Sheet>
  );
}

function Keypad({ onKey }) {
  return (
    <div className="k2-keypad">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => (
        <button type="button" key={k} onClick={() => onKey(k)} className={k === 'C' || k === '⌫' ? 'soft' : ''} aria-label={k === '⌫' ? 'Efase' : k === 'C' ? 'Efase tout' : k}>{k}</button>
      ))}
    </div>
  );
}

function FakeQr({ seed }) {
  const cells = useMemo(() => {
    let x = [...seed].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
    const out = [];
    for (let i = 0; i < 21 * 21; i++) { x = (x * 1103515245 + 12345) >>> 0; out.push((x >> 16) & 1); }
    return out;
  }, [seed]);
  const finder = (r, c) => (r < 7 && c < 7) || (r < 7 && c > 13) || (r > 13 && c < 7);
  return (
    <svg viewBox="0 0 21 21" className="k2-qr" shapeRendering="crispEdges" aria-hidden="true">
      {cells.map((v, i) => {
        const r = Math.floor(i / 21); const c = i % 21;
        if (finder(r, c)) return null;
        return v ? <rect key={i} x={c} y={r} width="1" height="1" /> : null;
      })}
      {[[0, 0], [0, 14], [14, 0]].map(([r, c]) => (
        <g key={`${r}${c}`}><rect x={c} y={r} width="7" height="7" /><rect x={c + 1} y={r + 1} width="5" height="5" fill="#fff" /><rect x={c + 2} y={r + 2} width="3" height="3" /></g>
      ))}
    </svg>
  );
}

function Checkout({ state, setState, cart, total, method, restaurant, onDone, onCancel }) {
  const [payment, setPayment] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const set = (patch) => setState((s) => ({ ...s, ...patch }));
  const dineIn = state.type === 'sou_plas';
  const tableNum = parseInt(state.table || '0', 10);
  const tableOk = !dineIn || (tableNum >= 1 && tableNum <= (restaurant?.tables.max || 50));
  const canGo = state.name.trim().length >= 2 && tableOk;
  const tableLabel = dineIn ? (restaurant?.tables.prefix || 'D-') + String(tableNum).padStart(2, '0') : null;

  const buildOrder = () => ({
    restaurantId: restaurant.id,
    kioskId: restaurant.kioskId,
    source: 'kiosk',
    type: state.type,
    customerName: state.name.trim().toUpperCase(),
    table: tableLabel,
    items: cart.map((l) => ({ itemId: l.itemId, name: l.name, qty: l.qty, unitPrice: l.unitPrice, selections: l.selections, detail: l.detail })),
    subtotal: total,
    total,
    payment: { method, mode: method === 'cash' ? 'counter' : method === 'card' ? 'card' : 'qr' },
  });

  // Kòmanse peman an lè kliyan an rive sou etap peman an.
  useEffect(() => {
    if (state.step !== 'pay' || method === 'cash' || payment) return undefined;
    let live = true;
    connector.startPayment({ amount: total, method, mode: method === 'card' ? 'card' : 'qr' }).then((p) => { if (live) setPayment(p); });
    return () => { live = false; };
  }, [state.step, method, total, payment]);

  useEffect(() => () => { if (payment) connector.cancelPayment(payment.paymentId); }, [payment]);

  // Swiv peman an; kòmand lan ale nan kizin nan sèlman apre peman an konfime.
  useEffect(() => {
    if (state.step !== 'pay' || !payment) return undefined;
    let stop = false;
    const id = setInterval(async () => {
      const st = await connector.getPaymentStatus(payment.paymentId);
      if (stop) return;
      if (st === 'paid') {
        clearInterval(id);
        setBusy(true);
        const res = await connector.submitOrder(buildOrder(), payment.paymentId);
        setPayment(null);
        set({ step: 'done', number: res.orderNumber, cash: false });
      } else if (st === 'failed' || st === 'cancelled') { clearInterval(id); setFailed(true); }
    }, 1200);
    return () => { stop = true; clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.step, payment]);

  const confirmCash = async () => {
    setBusy(true);
    const res = await connector.submitOrder(buildOrder(), null, { unpaid: true });
    set({ step: 'done', number: res.orderNumber, cash: true });
  };

  useEffect(() => {
    if (state.step !== 'done') return undefined;
    const id = setTimeout(onDone, 25000);
    return () => clearTimeout(id);
  }, [state.step, onDone]);

  const onKey = (k) => {
    if (k === 'C') return set({ table: '' });
    if (k === '⌫') return set({ table: state.table.slice(0, -1) });
    if (state.table.length >= 2) return undefined;
    return set({ table: (state.table + k).replace(/^0+/, '') });
  };

  if (state.step === 'details') {
    return (
      <Sheet wide onClose={onCancel}>
        <button type="button" className="k2-close abs" aria-label="Fèmen" onClick={onCancel}><IcX size={18} /></button>
        <div className="k2-co">
          <div className="k2-co-main">
            <span className="k2-eyebrow">Dènye etap</span>
            <h2>Kote w ap manje?</h2>
            <div className="k2-seg">
              <button type="button" className={dineIn ? 'on' : ''} onClick={() => set({ type: 'sou_plas' })}>Sou plas</button>
              <button type="button" className={!dineIn ? 'on' : ''} onClick={() => set({ type: 'pou_pote_ale', table: '' })}>Pou pote ale</button>
            </div>
            <label className="k2-field">
              <span>Non ou</span>
              <input id="k2-name" value={state.name} maxLength={18} autoComplete="off" placeholder="Egzanp: DON" onChange={(e) => set({ name: e.target.value })} />
            </label>
            <p className="k2-hint">{dineIn ? 'Antre nimewo ki sou kat tab la (D-01 rive D-50). N ap pote manje a ba ou.' : 'N ap rele non ou lè kòmand ou pare.'}</p>
          </div>
          {dineIn ? (
            <div className="k2-co-side">
              <div className="k2-tent"><span>Tab</span><strong>{restaurant?.tables.prefix || 'D-'}{state.table ? String(state.table).padStart(2, '0') : '__'}</strong></div>
              <Keypad onKey={onKey} />
            </div>
          ) : (
            <div className="k2-co-side center"><div className="k2-bag"><img src={cart[0]?.img} alt="" /></div></div>
          )}
        </div>
        <div className="k2-co-foot">
          <span>{cart.reduce((s, l) => s + l.qty, 0)} atik · <b>{fmt(total)} HTG</b> · {METHOD_LABEL[method]}</span>
          <button type="button" className="k2-pay slim" disabled={!canGo} onClick={() => set({ step: 'pay' })}>{method === 'cash' ? 'Kontinye' : 'Kontinye pou peye'}</button>
        </div>
      </Sheet>
    );
  }

  if (state.step === 'pay') {
    const wallet = method === 'moncash' || method === 'natcash';
    return (
      <Sheet wide>
        <div className="k2-paybox">
          <button type="button" className="k2-back" onClick={() => { if (payment) connector.cancelPayment(payment.paymentId); setPayment(null); setFailed(false); set({ step: 'details' }); }}><IcBack size={18} />Retounen</button>
          <div className="k2-paybox-amount"><span>Pou peye</span><strong><sup>HTG</sup>{fmt(total)}</strong><em>{METHOD_LABEL[method]}</em></div>
          {method === 'cash' && (
            <div className="k2-paybox-body">
              <h2>Peye nan kès la</h2>
              <p>Konfime kòmand lan, epi ale nan kès la ak nimewo w ap resevwa a. Kizin nan ap kòmanse prepare l lè kesye a fin resevwa lajan an.</p>
              <button type="button" className="k2-pay" disabled={busy} onClick={confirmCash}>Konfime, m ap peye nan kès la</button>
            </div>
          )}
          {wallet && (
            <div className="k2-paybox-body row">
              <div className="k2-qr-wrap">{payment ? <FakeQr seed={payment.paymentId} /> : <span className="k2-spin" />}<small>Demo</small></div>
              <div>
                <h2>Eskane ak {METHOD_LABEL[method]}</h2>
                <p>Louvri app {METHOD_LABEL[method]} ou, peze "Eskane", epi vize kòd la. Kòmand ou ap ale nan kizin nan lè peman an konfime.</p>
                <p className="k2-wait">{failed ? 'Peman an pa pase. Eseye ankò oswa chanje metòd.' : busy ? 'Peman resevwa…' : <><span className="k2-spin sm" />N ap tann peman an…</>}</p>
                {connector.DEMO_MODE && payment && !busy && <button type="button" className="k2-demo" onClick={() => connector.simulatePaid(payment.paymentId)}>Demo: konfime peman an</button>}
              </div>
            </div>
          )}
          {method === 'card' && (
            <div className="k2-paybox-body">
              <h2>Mete kat la nan lektè a</h2>
              <p>Swiv enstriksyon ki sou lektè kat la. Pa retire kat la anvan ou wè mesaj "Apwouve".</p>
              <p className="k2-wait">{busy ? 'Peman resevwa…' : <><span className="k2-spin sm" />N ap tann lektè a…</>}</p>
              {connector.DEMO_MODE && payment && !busy && <button type="button" className="k2-demo" onClick={() => connector.simulatePaid(payment.paymentId)}>Demo: konfime peman an</button>}
            </div>
          )}
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet wide>
      <div className="k2-done">
        <div className="k2-done-ticket">
          <span>Nimewo kòmand ou</span>
          <strong>{state.number}</strong>
          <div className="k2-done-tags">
            <b>{state.name.trim().toUpperCase()}</b>
            {tableLabel && <b className="o">Tab {tableLabel}</b>}
          </div>
          <div className="k2-dash light" />
          <small>{tableLabel ? 'N ap pote manje a sou tab ou.' : 'N ap rele non ou lè l pare.'}</small>
        </div>
        <div className="k2-done-body">
          <span className={`k2-done-icon ${state.cash ? 'cash' : ''}`}><IcCheck size={34} w={2.6} /></span>
          <h2>{state.cash ? <>Ale nan kès la<br />pou w peye.</> : <>Mèsi!<br />Kòmand ou an preparasyon.</>}</h2>
          <p>{state.cash ? `Bay kesye a nimewo ${state.number}. Total: ${fmt(total)} HTG. Kòmand ou ap kòmanse prepare lè w fin peye.` : `Peman ${METHOD_LABEL[method]} resevwa. Total: ${fmt(total)} HTG.`}</p>
          <button type="button" className="k2-pay slim" onClick={onDone}>Fini</button>
          <small className="k2-auto">Ekran an ap rekòmanse poukont li nan 25 segonn.</small>
        </div>
      </div>
    </Sheet>
  );
}

function AdminGate({ onClose }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState(false);
  const onKey = (k) => {
    setErr(false);
    if (k === 'C') return setCode('');
    if (k === '⌫') return setCode((c) => c.slice(0, -1));
    const next = (code + k).slice(0, 6);
    setCode(next);
    if (next.length === 6) {
      if (next === ADMIN_CODE) window.location.href = './machann.html';
      else { setErr(true); setTimeout(() => setCode(''), 500); }
    }
    return undefined;
  };
  return (
    <Sheet onClose={onClose}>
      <button type="button" className="k2-close abs" aria-label="Fèmen" onClick={onClose}><IcX size={18} /></button>
      <div className="k2-admin">
        <span className="k2-eyebrow">Pèsonèl restoran</span>
        <h2>Antre kòd admin nan</h2>
        <div className={`k2-dots ${err ? 'err' : ''}`}>{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} className={i < code.length ? 'on' : ''} />)}</div>
        <Keypad onKey={onKey} />
        <small>Demo: kòd la se 482 913</small>
      </div>
    </Sheet>
  );
}
