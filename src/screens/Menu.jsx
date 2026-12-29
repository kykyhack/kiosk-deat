import { useOrder, SCREENS } from '../state/OrderContext.jsx';
import { Photo } from '../components/Common.jsx';
import {
  IconArrow, IconBag, IconBowl, IconBox, IconCake, IconCart, IconCup, IconDown, IconNext, IconPin, IconPlus, IconUtensils,
} from '../components/Icons.jsx';
import { formatHTG } from '../i18n.js';

const CAT_ICONS = { main: IconUtensils, sides: IconBox, sauces: IconBowl, drinks: IconCup, desserts: IconCake };

/** Tit kategori a: dènye mo a an oranj. */
function SplitTitle({ text }) {
  const i = text.lastIndexOf(' ');
  if (i < 0) return <h1 className="menu-title"><span className="accent">{text}</span></h1>;
  return <h1 className="menu-title">{text.slice(0, i)} <span className="accent">{text.slice(i + 1)}</span></h1>;
}

export default function Menu({ restaurant, menu }) {
  const { state, t, actions, itemCount, total } = useOrder();
  const catId = state.menuCat || menu.categories[0]?.id;
  const items = menu.items.filter((i) => i.categoryId === catId);
  const cat = menu.categories.find((c) => c.id === catId);
  const toggleType = () => actions.setOrderType(state.orderType === 'sou_plas' ? 'pou_pote_ale' : 'sou_plas');

  return (
    <main className="screen menu-screen">
      <header className="menu-top">
        <button type="button" className="brand-btn" onClick={() => actions.go(SCREENS.WELCOME)} aria-label={t.back}>
          <span className="brand-word"><span>D-</span>eat</span>
          <span className="brand-tag">FOOD<i /> MARKET<i /> DELIVERY</span>
        </button>
        <div className="menu-resto">
          <span className="menu-resto-pin"><IconPin size={26} width={2.2} /></span>
          <span className="menu-resto-text"><strong>{restaurant.name}</strong><span>{restaurant.kioskLabel}</span></span>
        </div>
        <div className="menu-top-right">
          <button type="button" className="type-pill" onClick={toggleType}>
            {state.orderType === 'sou_plas' ? t.dineIn : t.takeAway}
            <IconDown size={18} width={2.6} />
          </button>
          <button
            type="button"
            className="cart-btn"
            aria-label={`${t.viewCart} (${itemCount})`}
            disabled={itemCount === 0}
            onClick={() => actions.go(SCREENS.CART)}
          >
            <IconCart size={34} width={1.9} />
            <span className="cart-count">{itemCount}</span>
          </button>
        </div>
      </header>

      <div className="menu-body">
        <nav className="cat-rail" aria-label="Kategori">
          {menu.categories.map((c) => {
            const Icon = CAT_ICONS[c.id] || IconUtensils;
            const on = c.id === catId;
            return (
              <button
                type="button"
                key={c.id}
                className={`cat ${on ? 'cat-on' : ''}`}
                aria-current={on ? 'true' : undefined}
                onClick={() => actions.setCat(c.id)}
              >
                {c.imageUrl ? <img className="cat-photo" src={c.imageUrl} alt="" /> : <Icon size={26} width={1.8} />}
                <span className="cat-label">{c.name}</span>
                {on && <IconNext size={18} width={2.4} />}
              </button>
            );
          })}
        </nav>

        <section className="menu-main">
          <div className="menu-head">
            <span className="eyebrow">{t.menuEyebrow}</span>
            <SplitTitle text={cat?.name || ''} />
            <p>{t.menuSubtitle}</p>
          </div>
          <div className="item-grid">
            {items.map((it) => (
              <button
                type="button"
                key={it.id}
                className={`item-card ${it.available ? '' : 'item-off'}`}
                onClick={() => it.available && actions.openItem(it.id)}
                disabled={!it.available}
              >
                <span className="item-plate">
                  <Photo src={it.imageUrl} alt={it.name} className="item-photo" />
                  {!it.available && <span className="badge-off">{t.unavailable}</span>}
                </span>
                <span className="item-info">
                  <span className="item-name">{it.name}</span>
                  <span className="item-desc">{it.description}</span>
                  <span className="item-foot">
                    <span className="item-price">{formatHTG(it.price)}</span>
                    {it.available && <span className="add-dot" aria-hidden="true"><IconPlus size={24} width={2.4} /></span>}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <aside className="cart-side" aria-label={t.yourOrder}>
          <div className="cart-side-head">
            <span className="cart-side-icon"><IconCart size={26} width={2} /></span>
            <span>{t.yourOrder}</span>
            {itemCount > 0 && <span className="count-badge">{itemCount}</span>}
          </div>
          {state.cart.length === 0 ? (
            <div className="cart-empty">
              <span className="empty-bag" aria-hidden="true">
                <i className="spark s1" /><i className="spark s2" /><i className="spark s3" />
                <i className="spark s4" /><i className="spark s5" /><i className="spark s6" />
                <IconBag size={64} width={1.6} />
              </span>
              <p>{t.emptyCart}</p>
            </div>
          ) : (
            <ul className="cart-mini">
              {state.cart.map((l) => (
                <li key={l.key}>
                  <span className="mini-qty">{l.qty}</span>
                  <span className="mini-text"><strong>{l.name}</strong>{l.detail && <span>{l.detail}</span>}</span>
                  <span className="mini-price">{formatHTG(l.unitPrice * l.qty)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="cart-side-total">
            <span>{t.total}</span>
            <strong>{formatHTG(total)}</strong>
          </div>
          <button type="button" className="btn btn-primary btn-lg btn-glow" disabled={itemCount === 0} onClick={() => actions.go(SCREENS.CART)}>
            {t.viewCart}<IconArrow size={24} width={2.4} />
          </button>
        </aside>
      </div>
    </main>
  );
}
