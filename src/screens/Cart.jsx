import { useOrder, SCREENS } from '../state/OrderContext.jsx';
import { TopBar, Photo, QtyStepper } from '../components/Common.jsx';
import { IconNext } from '../components/Icons.jsx';
import { formatHTG } from '../i18n.js';

export default function Cart({ menu }) {
  const { state, t, actions, itemCount, subtotal, total } = useOrder();
  const imageOf = (id) => menu.items.find((i) => i.id === id)?.imageUrl;
  const dineIn = state.orderType === 'sou_plas';

  return (
    <main className="screen">
      <TopBar onBack={() => actions.go(SCREENS.MENU)} backLabel={t.keepChoosing} />
      <div className="split-body">
        <section className="cart-main">
          <div className="title-row">
            <h1>{t.yourCart}</h1>
            <span className="chip chip-accent">{dineIn ? t.dineIn : t.takeAway} · {t.items(itemCount)}</span>
          </div>
          {state.cart.length === 0 ? (
            <div className="card empty-card">
              <p>{t.emptyCart}</p>
              <button type="button" className="btn btn-dark" onClick={() => actions.go(SCREENS.MENU)}>{t.keepChoosing}</button>
            </div>
          ) : (
            <ul className="card cart-list">
              {state.cart.map((l) => (
                <li key={l.key} className="cart-line">
                  <Photo src={imageOf(l.itemId)} alt={l.name} className="line-photo" />
                  <div className="line-text"><strong>{l.name}</strong>{l.detail && <span>{l.detail}</span>}</div>
                  <QtyStepper qty={l.qty} t={t} onMinus={() => actions.changeQty(l.key, -1)} onPlus={() => actions.changeQty(l.key, 1)} />
                  <span className="line-price">{formatHTG(l.unitPrice * l.qty)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="card summary">
          <h2>{t.summary}</h2>
          <div className="sum-row"><span>{t.subtotal}</span><span>{formatHTG(subtotal)}</span></div>
          <div className="sum-row"><span>{t.deliveryFee}</span><span className="ok">0 HTG · {dineIn ? t.dineInFee : t.takeAway.toLowerCase()}</span></div>
          <hr />
          <div className="sum-total"><span>{t.total}</span><strong>{formatHTG(total)}</strong></div>
          <div className="summary-actions">
            <button type="button" className="btn btn-primary btn-lg" disabled={itemCount === 0} onClick={() => actions.go(SCREENS.NAME_TABLE)}>
              {t.continue}<IconNext size={22} width={2.4} />
            </button>
            <button type="button" className="btn btn-outline" onClick={actions.reset}>{t.cancelOrder}</button>
          </div>
        </aside>
      </div>
    </main>
  );
}
