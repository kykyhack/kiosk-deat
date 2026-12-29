import { useMemo, useState } from 'react';
import { useOrder, SCREENS } from '../state/OrderContext.jsx';
import { Photo, QtyStepper } from '../components/Common.jsx';
import { IconClose } from '../components/Icons.jsx';
import { formatHTG } from '../i18n.js';

export default function ItemDetail({ menu }) {
  const { state, t, actions } = useOrder();
  const item = menu.items.find((i) => i.id === state.selectedItemId);

  const [selections, setSelections] = useState(() =>
    Object.fromEntries((item?.options || []).map((o) => [o.id, o.choices[0]?.id]))
  );
  const [note, setNote] = useState('');
  const [qty, setQty] = useState(1);

  const unitPrice = useMemo(() => {
    if (!item) return 0;
    return item.options.reduce((sum, o) => {
      const c = o.choices.find((x) => x.id === selections[o.id]);
      return sum + (c?.priceDelta || 0);
    }, item.price);
  }, [item, selections]);

  if (!item) return null;

  const add = () => {
    const parts = item.options.map((o) => o.choices.find((c) => c.id === selections[o.id])?.label).filter(Boolean);
    if (note.trim()) parts.push(note.trim());
    actions.addLine({
      itemId: item.id,
      name: item.name,
      unitPrice,
      qty,
      selections,
      note: note.trim(),
      detail: parts.join(' · '),
    });
  };

  return (
    <main className="screen item-screen">
      <div className="item-hero">
        <div className="item-hero-media">
          <Photo src={item.imageUrl} alt={item.name} className="item-hero-photo" />
          <button type="button" className="round-btn round-btn-float" onClick={() => actions.go(SCREENS.MENU)} aria-label={t.close}>
            <IconClose size={26} width={2.2} />
          </button>
        </div>
        <div className="item-head">
          <h1>{item.name}</h1>
          {item.description && <p>{item.description}</p>}
          <div className="item-head-price">{formatHTG(item.price)}</div>
        </div>
      </div>
      <section className="item-panel">

        {item.options.map((o) => (
          <fieldset key={o.id} className="opt-group">
            <legend>{o.label} <span>· {t.chooseOne}</span></legend>
            {o.choices.map((c) => {
              const on = selections[o.id] === c.id;
              return (
                <label key={c.id} className={`opt ${on ? 'opt-on' : ''}`}>
                  <input
                    type="radio"
                    name={o.id}
                    checked={on}
                    onChange={() => setSelections((s) => ({ ...s, [o.id]: c.id }))}
                  />
                  <span>{c.label}</span>
                  <span className="opt-extra">{c.priceDelta ? `+${formatHTG(c.priceDelta)}` : t.included}</span>
                </label>
              );
            })}
          </fieldset>
        ))}

        <div className="field">
          <label htmlFor="note">{t.noteForKitchen} <span>· {t.optional}</span></label>
          <input id="note" value={note} maxLength={80} placeholder={t.notePlaceholder} onChange={(e) => setNote(e.target.value)} />
        </div>

        <div className="item-actions">
          <QtyStepper qty={qty} t={t} size="lg" onMinus={() => setQty((q) => Math.max(1, q - 1))} onPlus={() => setQty((q) => Math.min(20, q + 1))} />
          <button type="button" className="btn btn-primary btn-lg btn-split" onClick={add}>
            <span>{t.addToCart}</span>
            <span>{formatHTG(unitPrice * qty)}</span>
          </button>
        </div>
      </section>
    </main>
  );
}
