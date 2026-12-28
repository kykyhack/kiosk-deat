import { useState } from 'react';
import { useOrder, SCREENS } from '../state/OrderContext.jsx';
import { TopBar, Stepper, Keypad } from '../components/Common.jsx';
import { IconAlert, IconNext } from '../components/Icons.jsx';
import { formatHTG } from '../i18n.js';

export default function NameTable({ restaurant }) {
  const { state, t, actions, total } = useOrder();
  const [error, setError] = useState('');
  const dineIn = state.orderType === 'sou_plas';
  const { prefix, min, max } = restaurant.tables;
  const fmt = (n) => prefix + String(n).padStart(2, '0');

  const digits = state.tableDigits;
  const tableNum = digits ? parseInt(digits, 10) : null;
  const tableLabel = digits ? prefix + digits.padStart(2, '0') : prefix + '__';
  const name = state.customerName.trim();
  const initial = name ? name[0] : '?';

  const summary = [name || '—', dineIn ? `${t.table} ${tableLabel}` : null, dineIn ? t.dineIn : t.takeAway]
    .filter(Boolean)
    .join(' · ');

  const next = () => {
    if (!name) return setError(t.needName);
    if (dineIn && (tableNum === null || tableNum < min || tableNum > max)) return setError(t.needTable(fmt(min), fmt(max)));
    setError('');
    actions.go(SCREENS.PAYMENT);
  };

  const press = (d) => {
    setError('');
    if (digits.length < 2) actions.setTableDigits(digits + d);
  };

  const labels = dineIn ? [t.stepCart, t.stepNameTable, t.stepPay] : [t.stepCart, t.stepName, t.stepPay];

  return (
    <main className="screen">
      <TopBar
        onBack={() => actions.go(SCREENS.CART)}
        backLabel={t.stepCart}
        center={<Stepper current={2} labels={labels} />}
        right={<strong className="topbar-total">{formatHTG(total)}</strong>}
      />
      <div className="split-body">
        <section className="nt-left">
          <div className="card name-card">
            <label htmlFor="name">{t.yourName}</label>
            <div className="name-field">
              <span className="avatar" aria-hidden="true">{initial}</span>
              <input
                id="name"
                value={state.customerName}
                placeholder={t.namePlaceholder}
                autoComplete="off"
                autoCapitalize="characters"
                onChange={(e) => { setError(''); actions.setName(e.target.value); }}
              />
            </div>
            <span className="hint">{t.nameHint}</span>
          </div>

          {dineIn && (
            <div className="card tent-card">
              <div className="tent" aria-hidden="true">
                <div className="tent-board">
                  <div className="tent-top">{t.tableLabel}</div>
                  <div className={`tent-num ${digits ? '' : 'tent-num-empty'}`}>{tableLabel}</div>
                </div>
                <div className="tent-pole" />
                <div className="tent-foot" />
              </div>
              <div className="tent-text">
                <h2>{t.tableTitle}</h2>
                <p>{t.tableHint}</p>
                <span className="chip chip-accent">{t.tableRange(fmt(min), fmt(max))}</span>
                <output className="sr-only" aria-live="polite">{tableLabel}</output>
              </div>
            </div>
          )}
        </section>

        <section className="card nt-right">
          {dineIn ? (
            <Keypad
              className="keypad-fill"
              onDigit={press}
              onBackspace={() => { setError(''); actions.setTableDigits(digits.slice(0, -1)); }}
              onClear={() => { setError(''); actions.setTableDigits(''); }}
              clearLabel={t.clear}
              eraseAria={t.erase}
              clearAria={t.clearAll}
            />
          ) : (
            <div className="takeaway-note">
              <h2>{t.takeAway}</h2>
              <p>{t.callName}</p>
            </div>
          )}
          {error ? (
            <div className="error" role="alert"><IconAlert size={20} />{error}</div>
          ) : (
            <div className="muted center">{summary}</div>
          )}
          <button type="button" className="btn btn-primary btn-lg" onClick={next}>
            {t.continueToPay}<IconNext size={22} width={2.4} />
          </button>
        </section>
      </div>
    </main>
  );
}
