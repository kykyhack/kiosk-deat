import { useOrder } from '../state/OrderContext.jsx';
import { LANGS } from '../i18n.js';
import { IconBag, IconTable, IconArrow, IconPin } from '../components/Icons.jsx';
import heroDefault from '../assets/hero.jpg';
import logoDeat from '../assets/logo-deat.png';
import logoMoncash from '../assets/pay/moncash.png';
import logoNatcash from '../assets/pay/natcash.png';
import { useState } from 'react';
import CustomerLogin from './CustomerLogin.jsx';

// Kwen koube ant foto a ak rès ekran an (kowòdone 0..1 nan kad la).
const EDGE = 'M0.95,0 C1.03,0.32 0.93,0.68 0.77,1';

export default function Welcome({ restaurant }) {
  const { state, t, actions } = useOrder();
  const [login, setLogin] = useState(false);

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
          <img className="logo-img" src={logoDeat} alt="D-eat" />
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
          </div>
        </div>
      </section>

      <section className="welcome-main">
        <div className="welcome-top">
        {state.customer ? (
          <div className="acc-chip">
            <span className="acc-avatar">{state.customer.name[0]}</span>
            <span className="acc-text"><strong>{t.accHello(state.customer.name)}</strong><span>★ {t.accPoints(state.customer.points)}</span></span>
            <button type="button" onClick={() => actions.setCustomer(null)}>{t.accLogout}</button>
          </div>
        ) : (
          <button type="button" className="acc-btn acc-btn-soon" disabled aria-disabled="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
            {t.account}
            <span className="soon-badge">Soon</span>
          </button>
        )}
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
          <span className="pay-badge pay-moncash"><img className="pay-logo" src={logoMoncash} alt="" />MonCash</span>
          <span className="pay-badge pay-natcash"><img className="pay-logo" src={logoNatcash} alt="" />NatCash</span>
          <span className="foot-sep" aria-hidden="true" />
          <span className="foot-text">{t.payWith}</span>
          <span className="powered">Powered by <img className="powered-logo" src={logoDeat} alt="D-eat" /></span>
        </footer>
      </section>
      {login && <CustomerLogin onClose={() => setLogin(false)} />}
    </main>
  );
}
