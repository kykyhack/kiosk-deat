import { useOrder } from '../state/OrderContext.jsx';
import { LANGS } from '../i18n.js';
import { IconBag, IconTable, IconArrow, IconPin, IconWallet } from '../components/Icons.jsx';
import heroDefault from '../assets/hero.jpg';

// Kwen koube ant foto a ak rès ekran an (kowòdone 0..1 nan kad la).
const EDGE = 'M0.95,0 C1.03,0.32 0.93,0.68 0.77,1';

export default function Welcome({ restaurant }) {
  const { state, t, actions } = useOrder();

  return (
    <main className="screen welcome">
      <div className="welcome-glow" aria-hidden="true">
        <span className="blob blob-a" />
        <span className="blob blob-b" />
        <span className="blob blob-c" />
      </div>

      <section className="welcome-hero" aria-label={restaurant?.name}>
        <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
          <clipPath id="heroClip" clipPathUnits="objectBoundingBox">
            <path d={`${EDGE} L0,1 L0,0 Z`} />
          </clipPath>
        </svg>
        <div className="hero-clip">
          <img className="hero-photo" src={restaurant?.coverUrl || heroDefault} alt="" />
          <div className="hero-shade" aria-hidden="true" />
          <div className="hero-gloss" aria-hidden="true" />
        </div>
        <svg className="hero-edge" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
          <path d={EDGE} />
        </svg>

        <div className="logo">
          <div className="logo-word"><span className="logo-d">D</span><span className="logo-dash">-</span>eat</div>
          <div className="logo-tag">FOOD<i /> MARKET<i /> DELIVERY</div>
        </div>

        <div className="resto-glass">
          {restaurant?.logoUrl ? (
            <img className="resto-mark" src={restaurant.logoUrl} alt="" />
          ) : (
            <span className="resto-mark resto-mark-empty"><IconPin size={24} width={2} /></span>
          )}
          <div className="resto-lines">
            <strong>{restaurant?.name}</strong>
            <span>{restaurant?.area}</span>
          </div>
        </div>
      </section>

      <section className="welcome-main">
        <div className="lang-switch" role="group" aria-label="Lang">
          {LANGS.map((l) => (
            <button
              type="button"
              key={l.id}
              className={`lang ${state.lang === l.id ? 'lang-on' : ''}`}
              aria-pressed={state.lang === l.id}
              onClick={() => actions.setLang(l.id)}
            >
              {l.label}
            </button>
          ))}
        </div>

        <div className="welcome-copy">
          <h1><span>{t.welcomeTitle1}</span><span className="accent">{t.welcomeTitle2}</span></h1>
          <p>{t.welcomeQuestion}</p>
        </div>

        <div className="mode-grid">
          <button type="button" className="mode-card mode-dine" onClick={() => actions.start('sou_plas')}>
            <span className="mode-sheen" aria-hidden="true" />
            <span className="mode-icon"><IconTable size={34} width={1.9} /></span>
            <span className="mode-bottom">
              <span className="mode-text"><strong>{t.dineIn}</strong><span>{t.dineInSub}</span></span>
              <span className="mode-arrow" aria-hidden="true"><IconArrow size={20} width={2.4} /></span>
            </span>
          </button>
          <button type="button" className="mode-card mode-take" onClick={() => actions.start('pou_pote_ale')}>
            <span className="mode-sheen" aria-hidden="true" />
            <span className="mode-icon"><IconBag size={32} width={1.9} /></span>
            <span className="mode-bottom">
              <span className="mode-text"><strong>{t.takeAway}</strong><span>{t.takeAwaySub}</span></span>
              <span className="mode-arrow" aria-hidden="true"><IconArrow size={20} width={2.4} /></span>
            </span>
          </button>
        </div>

        <footer className="welcome-foot">
          <span className="pay-badge pay-moncash"><span className="pay-dot"><IconWallet size={14} width={2.2} /></span>MonCash</span>
          <span className="pay-badge pay-natcash"><span className="pay-dot"><IconWallet size={14} width={2.2} /></span>NatCash</span>
          <span className="foot-sep" aria-hidden="true" />
          <span className="foot-text">{t.payWith}</span>
          <span className="powered">Powered by <span className="mini-logo-word"><span>D-</span>eat</span></span>
        </footer>
      </section>
    </main>
  );
}
