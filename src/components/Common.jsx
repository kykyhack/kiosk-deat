import { IconBack, IconBackspace, IconCheck, IconImage, IconMinus, IconPlus } from './Icons.jsx';
import { formatHTG } from '../i18n.js';

/** Ba anlè ekran an: bouton retounen, yon zòn nan mitan ak yon zòn adwat. */
export function TopBar({ onBack, backLabel, backAria, center, right }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        {onBack && (
          <button type="button" className="round-btn" onClick={onBack} aria-label={backAria || backLabel}>
            <IconBack size={24} />
          </button>
        )}
        {backLabel && <span className="topbar-label">{backLabel}</span>}
      </div>
      {center && <div className="topbar-center">{center}</div>}
      <div className="topbar-right">{right}</div>
    </header>
  );
}

/** Etap kòmand lan: Panye → Non (ak tab) → Peman. */
export function Stepper({ current, labels }) {
  return (
    <ol className="stepper" aria-label="Etap">
      {labels.map((label, i) => {
        const n = i + 1;
        const state = n < current ? 'done' : n === current ? 'current' : 'todo';
        return (
          <li key={label} className={`step step-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            {i > 0 && <span className={`step-line ${n <= current ? 'on' : ''}`} aria-hidden="true" />}
            <span className="step-dot">{state === 'done' ? <IconCheck size={15} width={3} /> : n}</span>
            <span className="step-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Foto yon plat oswa yon plas vid si pa gen foto. */
export function Photo({ src, alt, className = '', label = '' }) {
  if (src) return <img className={`photo ${className}`} src={src} alt={alt} />;
  return (
    <div className={`photo photo-empty ${className}`} role="img" aria-label={alt}>
      <IconImage size={36} width={1.5} />
      {label && <span>{label}</span>}
    </div>
  );
}

export function QtyStepper({ qty, onMinus, onPlus, t, size = 'md' }) {
  return (
    <div className={`qty qty-${size}`}>
      <button type="button" onClick={onMinus} aria-label={t.removeOne}><IconMinus size={22} width={2.4} /></button>
      <span aria-live="polite">{qty}</span>
      <button type="button" onClick={onPlus} aria-label={t.addOne}><IconPlus size={22} width={2.4} /></button>
    </div>
  );
}

/** Klavye nimerik pou ekran touch. `keys` gen 12 bouton. */
export function Keypad({ onDigit, onBackspace, onClear, clearLabel, eraseAria, clearAria, extraKey, className = '' }) {
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  return (
    <div className={`keypad ${className}`}>
      {digits.map((d) => (
        <button type="button" key={d} className="key" onClick={() => onDigit(d)}>{d}</button>
      ))}
      {extraKey || (
        <button type="button" className="key key-soft key-text" onClick={onClear} aria-label={clearAria}>{clearLabel}</button>
      )}
      <button type="button" className="key" onClick={() => onDigit('0')}>0</button>
      <button type="button" className="key key-soft" onClick={onBackspace} aria-label={eraseAria}><IconBackspace size={30} /></button>
    </div>
  );
}

export function Price({ value }) {
  return <>{formatHTG(value)}</>;
}
