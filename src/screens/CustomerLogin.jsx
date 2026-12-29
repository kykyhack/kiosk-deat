import { useState } from 'react';
import { useOrder } from '../state/OrderContext.jsx';
import { Keypad } from '../components/Common.jsx';
import * as platform from '../services/platform.js';

// Login kliyan sou kiosk la: telefòn → kòd SMS → (premye fwa) non.
export default function CustomerLogin({ onClose }) {
  const { t, actions } = useOrder();
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const [error, setError] = useState('');

  const value = step === 'phone' ? phone : code;
  const setValue = step === 'phone' ? setPhone : setCode;
  const max = step === 'phone' ? 8 : 6;
  const shown = step === 'phone' ? phone.replace(/(\d{4})(?=\d)/, '$1 ') : code.padEnd(6, '·').split('').join(' ');

  const send = () => {
    const r = platform.sendOtp(phone);
    setDemoCode(r.demoCode);
    setStep('code');
    setError('');
  };
  const verify = () => {
    const r = platform.verifyOtp(phone, code);
    if (!r.ok) { setError(t.accBadCode); setCode(''); return; }
    if (r.isNew) { setStep('name'); return; }
    actions.setCustomer(r.customer);
    onClose();
  };
  const create = () => {
    const c = platform.registerCustomer(phone, name);
    actions.setCustomer(c);
    onClose();
  };

  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="acc-title" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal acc-modal">
        <h2 id="acc-title">{step === 'name' ? t.accName : t.accTitle}</h2>
        <p>{step === 'phone' ? t.accSub : step === 'code' ? t.accCodeHint(phone.replace(/(\d{4})(?=\d)/, '$1 ')) : t.accNameSub}</p>

        {step === 'name' ? (
          <input className="acc-name" value={name} maxLength={18} autoFocus placeholder="DON" onChange={(e) => setName(e.target.value.toUpperCase())} />
        ) : (
          <>
            <div className="acc-display" aria-live="polite">
              {step === 'phone' && <span className="acc-prefix">+509</span>}
              <strong>{shown || <i>____ ____</i>}</strong>
            </div>
            {step === 'code' && demoCode && <span className="acc-demo">Demo: kòd la se {demoCode}</span>}
            {error && <span className="acc-error" role="alert">{error}</span>}
            <Keypad
              className="acc-keypad"
              onDigit={(d) => { setError(''); setValue((v) => (v.length >= max ? v : v + d)); }}
              onBackspace={() => setValue((v) => v.slice(0, -1))}
              onClear={() => setValue('')}
              clearLabel="C"
            />
          </>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>{t.accCancel}</button>
          {step === 'phone' && <button type="button" className="btn btn-primary" disabled={phone.length !== 8} onClick={send}>{t.accSend}</button>}
          {step === 'code' && <button type="button" className="btn btn-primary" disabled={code.length !== 6} onClick={verify}>{t.accVerify}</button>}
          {step === 'name' && <button type="button" className="btn btn-primary" disabled={name.trim().length < 2} onClick={create}>{t.accCreate}</button>}
        </div>
      </div>
    </div>
  );
}
