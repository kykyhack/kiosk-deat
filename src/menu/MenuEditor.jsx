import { useEffect, useMemo, useRef, useState } from 'react';
import { menuApi } from '../services/backend.js';
import { formatHTG } from '../i18n.js';

// Editè meni an: machann nan (pwòp restoran l) ak Super Admin nan (nenpòt restoran).
const sv = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
const I = ({ size = 20, w = 2, children }) => <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth={w} {...sv}>{children}</svg>;
const IcPlus = (p) => <I {...p}><path d="M12 5v14M5 12h14" /></I>;
const IcSearch = (p) => <I {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></I>;
const IcEdit = (p) => <I {...p}><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M14 6l4 4" /></I>;
const IcTrash = (p) => <I {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></I>;
const IcX = (p) => <I {...p}><path d="M6 6l12 12M18 6L6 18" /></I>;
const IcImage = (p) => <I {...p}><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></I>;
const IcList = (p) => <I {...p}><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></I>;

const uid = () => Math.random().toString(36).slice(2, 9);

/** Redimansyone foto a sou tablèt la anvan l monte (max 900 px, webp). */
function resizeImage(file, max = 900) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let data = c.toDataURL('image/webp', 0.84);
      if (!data.startsWith('data:image/webp')) data = c.toDataURL('image/jpeg', 0.85);
      resolve(data);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Foto sa a pa ka li.')); };
    img.src = url;
  });
}

function Switch({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`me-switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

export default function MenuEditor({ role, restaurantId, restaurantName }) {
  const api = useMemo(() => menuApi(role, restaurantId), [role, restaurantId]);
  const [menu, setMenu] = useState(null);
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const [cats, setCats] = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const [toast, setToast] = useState(null);

  const say = (t) => { setToast(t); clearTimeout(say.t); say.t = setTimeout(() => setToast(null), 2600); };
  const load = () => api.load().then(setMenu).catch((e) => say(e.message));
  useEffect(() => { setMenu(null); setCat('all'); load(); }, [api]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!menu) return <div className="me"><p className="me-empty">Chajman meni an…</p></div>;

  const catName = (id) => menu.categories.find((c) => c.id === id)?.name || 'San kategori';
  const shown = menu.items.filter((i) => (cat === 'all' || i.categoryId === cat) && (!q || i.name.toLowerCase().includes(q.toLowerCase())));
  const quick = async (it, patch) => {
    setMenu((m) => ({ ...m, items: m.items.map((x) => (x.id === it.id ? { ...x, ...patch } : x)) }));
    try { await api.updateItem(it.id, patch); } catch (e) { say(e.message); load(); }
  };
  const remove = async (it) => {
    setConfirmDel(null);
    try { await api.removeItem(it.id); say(`${it.name} efase.`); load(); } catch (e) { say(e.message); }
  };

  return (
    <div className="me">
      <div className="me-bar">
        <div className="me-tabs" role="tablist">
          <button type="button" className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>Tout <small>{menu.items.length}</small></button>
          {menu.categories.map((c) => (
            <button type="button" key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>
              {c.imageUrl && <img className="me-tab-img" src={c.imageUrl} alt="" />}{c.name} <small>{menu.items.filter((i) => i.categoryId === c.id).length}</small>
            </button>
          ))}
        </div>
        <label className="me-search"><IcSearch size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chèche yon pwodui" /></label>
        <button type="button" className="me-btn ghost" onClick={() => setCats(true)}><IcList size={18} />Kategori</button>
        <button type="button" className="me-btn primary" onClick={() => setEditing({ isNew: true, categoryId: cat !== 'all' ? cat : menu.categories[0]?.id || '' })}><IcPlus size={18} w={2.4} />Ajoute pwodui</button>
      </div>

      {role === 'super' && restaurantName && <p className="me-note">Ou ap modifye meni <b>{restaurantName}</b>. Chanjman yo parèt sou kiosk restoran an touswit.</p>}

      <div className="me-grid">
        {shown.map((it) => (
          <article key={it.id} className={`me-card ${it.available ? '' : 'off'}`}>
            <button type="button" className="me-photo" onClick={() => setEditing(it)} aria-label={`Modifye ${it.name}`}>
              {it.imageUrl ? <img src={it.imageUrl} alt="" loading="lazy" /> : <span className="me-nophoto"><IcImage size={28} />Pa gen foto</span>}
              {!it.available && <span className="me-badge dark">Fini</span>}
              {it.available && !it.visibleKiosk && <span className="me-badge">Kache sou kiosk</span>}
            </button>
            <div className="me-info">
              <span className="me-cat">{catName(it.categoryId)}</span>
              <strong>{it.name}</strong>
              <span className="me-price">{formatHTG(it.price)}</span>
            </div>
            <div className="me-toggles">
              <label><Switch on={it.available} label={`${it.name} disponib`} onChange={(v) => quick(it, { available: v })} />Disponib</label>
              <label><Switch on={it.visibleKiosk} label={`${it.name} sou kiosk`} onChange={(v) => quick(it, { visibleKiosk: v })} />Kiosk</label>
              <label><Switch on={it.visibleApp} label={`${it.name} sou app`} onChange={(v) => quick(it, { visibleApp: v })} />App</label>
            </div>
            <div className="me-actions">
              <button type="button" onClick={() => setEditing(it)}><IcEdit size={16} />Modifye</button>
              {confirmDel === it.id
                ? <button type="button" className="danger" onClick={() => remove(it)}>Konfime efase</button>
                : <button type="button" className="icon" aria-label={`Efase ${it.name}`} onClick={() => setConfirmDel(it.id)}><IcTrash size={16} /></button>}
            </div>
          </article>
        ))}
        {shown.length === 0 && (
          <div className="me-empty-box">
            <IcImage size={34} />
            <strong>{menu.items.length ? 'Pa gen pwodui la a.' : 'Meni an vid.'}</strong>
            <span>Peze "Ajoute pwodui" pou mete premye plat la.</span>
          </div>
        )}
      </div>

      {editing && <ItemModal item={editing} menu={menu} api={api} onClose={() => setEditing(null)} onSaved={(msg) => { setEditing(null); say(msg); load(); }} />}
      {cats && <CategoriesModal menu={menu} api={api} onClose={() => setCats(false)} onChanged={load} say={say} />}
      {toast && <div className="me-toast" role="status">{toast}</div>}
    </div>
  );
}

function Modal({ title, onClose, children, wide }) {
  return (
    <div className="me-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`me-modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true">
        <div className="me-modal-head"><h2>{title}</h2><button type="button" className="me-x" aria-label="Fèmen" onClick={onClose}><IcX size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

function ItemModal({ item, menu, api, onClose, onSaved }) {
  const [f, setF] = useState(() => ({
    name: item.name || '', description: item.description || '', price: item.price ? String(item.price) : '', categoryId: item.categoryId || '',
    imageUrl: item.imageUrl || '', available: item.available !== false, visibleKiosk: item.visibleKiosk !== false, visibleApp: item.visibleApp !== false,
    options: JSON.parse(JSON.stringify(item.options || [])),
  }));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [newCat, setNewCat] = useState('');
  const fileRef = useRef(null);
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setError(''); };

  const pick = async (file) => {
    if (!file) return;
    setUploading(true);
    try { set('imageUrl', await api.upload(await resizeImage(file))); } catch (e) { setError(e.message); }
    setUploading(false);
  };

  const setOpt = (gi, patch) => set('options', f.options.map((g, i) => (i === gi ? { ...g, ...patch } : g)));
  const setChoice = (gi, ci, patch) => setOpt(gi, { choices: f.options[gi].choices.map((c, i) => (i === ci ? { ...c, ...patch } : c)) });

  const save = async () => {
    const price = Math.round(Number(f.price));
    if (!f.name.trim()) return setError('Mete non pwodui a.');
    if (!price || price <= 0) return setError('Mete yon pri ki valid.');
    setBusy(true);
    try {
      let categoryId = f.categoryId;
      if (categoryId === '__new') {
        if (!newCat.trim()) { setBusy(false); return setError('Mete non nouvo kategori a.'); }
        categoryId = (await api.addCategory(newCat.trim())).id;
      }
      const options = f.options
        .map((g) => ({ ...g, label: g.label.trim(), choices: g.choices.filter((c) => c.label.trim()).map((c) => ({ ...c, label: c.label.trim(), priceDelta: Math.max(0, Math.round(Number(c.priceDelta) || 0)) })) }))
        .filter((g) => g.label && g.choices.length);
      const payload = { name: f.name.trim(), description: f.description.trim(), price, categoryId: categoryId || null, imageUrl: f.imageUrl || null, available: f.available, visibleKiosk: f.visibleKiosk, visibleApp: f.visibleApp, options };
      if (item.isNew) await api.addItem(payload); else await api.updateItem(item.id, payload);
      onSaved(item.isNew ? `${payload.name} ajoute nan meni an.` : `${payload.name} anrejistre.`);
    } catch (e) { setError(e.message); }
    setBusy(false);
    return undefined;
  };

  return (
    <Modal title={item.isNew ? 'Nouvo pwodui' : `Modifye ${item.name}`} onClose={onClose} wide>
      <div className="me-form">
        <div className="me-form-photo">
          <button type="button" className={`me-drop ${f.imageUrl ? 'has' : ''}`} onClick={() => fileRef.current?.click()} disabled={uploading}>
            {f.imageUrl ? <img src={f.imageUrl} alt="" /> : <span><IcImage size={34} />Ajoute yon foto</span>}
            {uploading && <span className="me-uploading">Foto a ap monte…</span>}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
          <div className="me-photo-actions">
            <button type="button" className="me-btn ghost sm" onClick={() => fileRef.current?.click()} disabled={uploading}>{f.imageUrl ? 'Chanje foto a' : 'Chwazi yon foto'}</button>
            {f.imageUrl && <button type="button" className="me-btn ghost sm" onClick={() => set('imageUrl', '')}>Retire</button>}
          </div>
          <small>Foto kare oswa orizontal, byen klere. Li redimansyone otomatikman.</small>
        </div>

        <div className="me-form-fields">
          <label className="me-field"><span>Non pwodui a</span><input value={f.name} maxLength={120} onChange={(e) => set('name', e.target.value)} placeholder="Egz. Griyo ak bannann peze" /></label>
          <label className="me-field"><span>Deskripsyon</span><textarea rows={2} maxLength={500} value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="Sa ki ladan l" /></label>
          <div className="me-row">
            <label className="me-field"><span>Pri (HTG)</span><input inputMode="numeric" value={f.price} onChange={(e) => set('price', e.target.value.replace(/\D/g, ''))} placeholder="850" /></label>
            <label className="me-field"><span>Kategori</span>
              <select value={f.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
                <option value="">San kategori</option>
                {menu.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                <option value="__new">+ Nouvo kategori…</option>
              </select>
            </label>
          </div>
          {f.categoryId === '__new' && <label className="me-field"><span>Non nouvo kategori a</span><input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Egz. Bwason" /></label>}

          <div className="me-switches">
            <label><Switch on={f.available} label="Disponib" onChange={(v) => set('available', v)} /><span><b>Disponib</b><small>Etenn li lè l fini</small></span></label>
            <label><Switch on={f.visibleKiosk} label="Sou kiosk" onChange={(v) => set('visibleKiosk', v)} /><span><b>Sou kiosk la</b></span></label>
            <label><Switch on={f.visibleApp} label="Sou app" onChange={(v) => set('visibleApp', v)} /><span><b>Sou app D-eat la</b></span></label>
          </div>

          <div className="me-options">
            <div className="me-options-head">
              <span>Akonpayman ak chwa</span>
              <button type="button" className="me-btn ghost sm" onClick={() => set('options', [...f.options, { id: uid(), label: '', required: true, choices: [{ id: uid(), label: '', priceDelta: 0 }] }])}><IcPlus size={16} />Ajoute yon gwoup</button>
            </div>
            {f.options.length === 0 && <p className="me-hint">Egz. "Akonpayman": Bannann peze, Diri ak pwa (+100), Frit (+150).</p>}
            {f.options.map((g, gi) => (
              <div key={g.id} className="me-group">
                <div className="me-group-head">
                  <input value={g.label} onChange={(e) => setOpt(gi, { label: e.target.value })} placeholder="Non gwoup la (egz. Akonpayman)" />
                  <label className="me-check"><input type="checkbox" checked={g.required} onChange={(e) => setOpt(gi, { required: e.target.checked })} />Obligatwa</label>
                  <button type="button" className="me-icon" aria-label="Efase gwoup la" onClick={() => set('options', f.options.filter((_, i) => i !== gi))}><IcTrash size={16} /></button>
                </div>
                {g.choices.map((c, ci) => (
                  <div key={c.id} className="me-choice">
                    <input value={c.label} onChange={(e) => setChoice(gi, ci, { label: e.target.value })} placeholder="Chwa (egz. Bannann peze)" />
                    <span className="me-plus">+</span>
                    <input className="me-delta" inputMode="numeric" value={c.priceDelta || ''} onChange={(e) => setChoice(gi, ci, { priceDelta: e.target.value.replace(/\D/g, '') })} placeholder="0" />
                    <span className="me-htg">HTG</span>
                    <button type="button" className="me-icon" aria-label="Efase chwa a" onClick={() => setOpt(gi, { choices: g.choices.filter((_, i) => i !== ci) })}><IcX size={16} /></button>
                  </div>
                ))}
                <button type="button" className="me-link" onClick={() => setOpt(gi, { choices: [...g.choices, { id: uid(), label: '', priceDelta: 0 }] })}>+ Ajoute yon chwa</button>
              </div>
            ))}
          </div>
        </div>
      </div>
      {error && <p className="me-error" role="alert">{error}</p>}
      <div className="me-modal-foot">
        <button type="button" className="me-btn ghost" onClick={onClose}>Anile</button>
        <button type="button" className="me-btn primary" disabled={busy || uploading} onClick={save}>{busy ? 'Anrejistreman…' : item.isNew ? 'Ajoute nan meni an' : 'Anrejistre'}</button>
      </div>
    </Modal>
  );
}

function CategoryPhoto({ c, api, onChanged, say }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file) => {
    if (!file) return;
    setBusy(true);
    try { const url = await api.upload(await resizeImage(file, 600)); await api.updateCategory(c.id, { imageUrl: url }); onChanged(); say('Foto kategori a anrejistre.'); } catch (e) { say(e.message); }
    setBusy(false);
  };
  return (
    <>
      <button type="button" className={`me-cat-photo ${c.imageUrl ? 'has' : ''}`} disabled={busy} onClick={() => ref.current?.click()} aria-label={`Foto ${c.name}`}>
        {c.imageUrl ? <img src={c.imageUrl} alt="" /> : <IcImage size={18} />}
        {busy && <span>…</span>}
      </button>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
    </>
  );
}

function CategoriesModal({ menu, api, onClose, onChanged, say }) {
  const [name, setName] = useState('');
  const [names, setNames] = useState(() => Object.fromEntries(menu.categories.map((c) => [c.id, c.name])));
  const add = async () => {
    if (!name.trim()) return;
    try { const c = await api.addCategory(name.trim()); setNames((n) => ({ ...n, [c.id]: c.name })); setName(''); onChanged(); } catch (e) { say(e.message); }
  };
  const rename = async (c) => {
    const v = (names[c.id] || '').trim();
    if (!v || v === c.name) return;
    try { await api.updateCategory(c.id, { name: v }); onChanged(); say('Kategori a chanje.'); } catch (e) { say(e.message); }
  };
  const remove = async (c) => {
    try { await api.removeCategory(c.id); onChanged(); say(`${c.name} efase.`); } catch (e) { say(e.message); }
  };
  return (
    <Modal title="Kategori yo" onClose={onClose}>
      <div className="me-cats">
        {menu.categories.map((c) => (
          <div key={c.id} className="me-cat-row">
            <CategoryPhoto c={c} api={api} onChanged={onChanged} say={say} />
            <input value={names[c.id] ?? c.name} onChange={(e) => setNames((n) => ({ ...n, [c.id]: e.target.value }))} onBlur={() => rename(c)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
            <span>{menu.items.filter((i) => i.categoryId === c.id).length} pwodui</span>
            <button type="button" className="me-icon" aria-label={`Efase ${c.name}`} onClick={() => remove(c)}><IcTrash size={16} /></button>
          </div>
        ))}
        {menu.categories.length === 0 && <p className="me-hint">Pa gen kategori ankò.</p>}
        {menu.categories.length > 0 && <p className="me-hint">Peze kare foto a pou mete oswa chanje foto kategori a. Li parèt sou kiosk la.</p>}
        <div className="me-cat-add">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nouvo kategori (egz. Desè)" onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
          <button type="button" className="me-btn primary" onClick={add} disabled={!name.trim()}><IcPlus size={16} w={2.4} />Ajoute</button>
        </div>
      </div>
    </Modal>
  );
}
