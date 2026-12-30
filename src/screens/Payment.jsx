import { useCallback, useEffect, useRef, useState } from 'react';
import { useOrder, SCREENS } from '../state/OrderContext.jsx';
import { TopBar, Stepper, Keypad } from '../components/Common.jsx';
import { IconAlert, IconCash, IconCard, IconClock, IconPhone, IconQr } from '../components/Icons.jsx';
import { formatHTG } from '../i18n.js';
import * as connector from '../services/connector.js';
import QRCode from 'qrcode';
import logoMoncash from '../assets/pay/moncash.png';
import logoNatcash from '../assets/pay/natcash.png';
import logoVisa from '../assets/pay/visa.svg';
import logoMastercard from '../assets/pay/mastercard.svg';

// Vrè kòd QR (lyen paj peman MonCash la). Kliyan an eskane l ak kamera telefòn li.
function PayQr({ data, label }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    if (!data) { setSrc(''); return undefined; }
    QRCode.toDataURL(data, { width: 600, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#17181A', light: '#FFFFFF' } })
      .then((u) => { if (alive) setSrc(u); }).catch(() => setSrc(''));
    return () => { alive = false; };
  }, [data]);
  return src ? <img className="qr-img" src={src} alt={`QR ${label}`} /> : null;
}

const METHODS = [
  { id: 'moncash', label: 'MonCash', wallet: true, logos: [logoMoncash] },
  { id: 'natcash', label: 'NatCash', wallet: true, logos: [logoNatcash], soon: true },
  { id: 'card', label: null, wallet: false, logos: [logoVisa, logoMastercard], soon: true },
  { id: 'cash', label: null, wallet: false, cash: true },
];

export default function Payment({ restaurant }) {
  const { state, t, actions, total } = useOrder();
  const [method, setMethod] = useState('moncash');
  const [mode, setMode] = useState('qr');
  const [phone, setPhone] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | starting | waiting | failed | submitting
  const [error, setError] = useState('');
  const [payment, setPayment] = useState(null);
  const paymentRef = useRef(null);

  const dineIn = state.orderType === 'sou_plas';
  const current = METHODS.find((m) => m.id === method);
  const isCash = !!current.cash;
  const methodLabel = current.label || (isCash ? t.cash : t.debitCard);
  const isWallet = current.wallet;

  const cancelCurrent = useCallback(() => {
    if (paymentRef.current) connector.cancelPayment(paymentRef.current.paymentId);
    paymentRef.current = null;
    setPayment(null);
  }, []);

  const begin = useCallback(async (req) => {
    cancelCurrent();
    setError('');
    setPhase('starting');
    try {
      const p = await connector.startPayment({ amount: total, customerName: state.customerName.trim(), ...req });
      paymentRef.current = p;
      setPayment(p);
      setPhase('waiting');
    } catch (e) {
      setError(e?.message && e.status >= 500 ? e.message : '');
      setPhase('failed');
    }
  }, [cancelCurrent, total, state.customerName]);

  // QR ak kat: kòmanse peman an touswit. Nimewo: tann kliyan an voye demann lan.
  useEffect(() => {
    if (method === 'cash') { cancelCurrent(); setPhase('idle'); }
    else if (method === 'card') begin({ method });
    else if (mode === 'qr') begin({ method, mode: 'qr' });
    else { cancelCurrent(); setPhase('idle'); }
    return () => {};
  }, [method, mode, begin, cancelCurrent]);

  // Anile peman an si kliyan an kite ekran an.
  useEffect(() => () => cancelCurrent(), [cancelCurrent]);

  // Swiv estati peman an.
  useEffect(() => {
    if (phase !== 'waiting' || !payment) return undefined;
    let stop = false;
    const tick = async () => {
      const status = await connector.getPaymentStatus(payment.paymentId);
      if (stop || paymentRef.current?.paymentId !== payment.paymentId) return;
      if (status === 'paid') {
        setPhase('submitting');
        const order = {
          restaurantId: restaurant.id,
          kioskId: restaurant.kioskId,
          source: 'kiosk',
          type: state.orderType,
          customerName: state.customerName.trim(),
          customerId: state.customer?.id || null,
          customerToken: state.customer?.token || null,
          table: dineIn ? restaurant.tables.prefix + state.tableDigits.padStart(2, '0') : null,
          items: state.cart.map((l) => ({ itemId: l.itemId, name: l.name, qty: l.qty, unitPrice: l.unitPrice, selections: l.selections, note: l.note, detail: l.detail })),
          subtotal: total,
          total,
          payment: { method, mode: method === 'card' ? 'card' : mode },
        };
        const res = await connector.submitOrder(order, payment.paymentId);
        paymentRef.current = null;
        actions.finish({ ...res, methodLabel, method, total, table: order.table, name: order.customerName, items: order.items, type: order.type });
      } else if (status === 'failed' || status === 'cancelled') {
        setPhase('failed');
      }
    };
    const id = setInterval(tick, 1500);
    return () => { stop = true; clearInterval(id); };
  }, [phase, payment, actions, restaurant, state, dineIn, total, method, mode, methodLabel]);

  // Kach: kòmand lan anrejistre men li pa ale nan kizin nan toutotan kesye a pa konfime peman an.
  const submitCash = async () => {
    setPhase('submitting');
    const order = {
      restaurantId: restaurant.id,
      kioskId: restaurant.kioskId,
      source: 'kiosk',
      type: state.orderType,
      customerName: state.customerName.trim(),
          customerId: state.customer?.id || null,
          customerToken: state.customer?.token || null,
      table: dineIn ? restaurant.tables.prefix + state.tableDigits.padStart(2, '0') : null,
      items: state.cart.map((l) => ({ itemId: l.itemId, name: l.name, qty: l.qty, unitPrice: l.unitPrice, selections: l.selections, note: l.note, detail: l.detail })),
      subtotal: total,
      total,
      payment: { method: 'cash', mode: 'counter' },
    };
    const res = await connector.submitOrder(order, null, { unpaid: true });
    actions.finish({ ...res, methodLabel, total, table: order.table, name: order.customerName, cash: true });
  };

  const sendPhone = () => {
    if (phone.length !== 8) return setError(t.needPhone);
    begin({ method, mode: 'phone', phone });
  };

  const formattedPhone = phone.replace(/(\d{4})(?=\d)/, '$1 ');
  const labels = dineIn ? [t.stepCart, t.stepNameTable, t.stepPay] : [t.stepCart, t.stepName, t.stepPay];

  return (
    <main className="screen">
      <TopBar
        onBack={() => actions.go(SCREENS.NAME_TABLE)}
        backLabel={dineIn ? t.stepNameTable : t.stepName}
        center={<Stepper current={3} labels={labels} />}
        right={<strong className="topbar-total">{formatHTG(total)}</strong>}
      />
      <div className="split-body">
        <section className="pay-left">
          <h1>{t.howPay}</h1>
          <div className="method-list" role="radiogroup" aria-label={t.howPay}>
            {METHODS.filter((m) => !(restaurant?.blockedMethods || []).includes(m.id)).map((m) => (
              <button
                type="button"
                role="radio"
                aria-checked={m.id === method}
                aria-disabled={m.soon || undefined}
                disabled={m.soon}
                key={m.id}
                className={`method ${m.id === method ? 'method-on' : ''} ${m.soon ? 'method-soon' : ''}`}
                onClick={() => !m.soon && setMethod(m.id)}
              >
                <span className={`method-logo ${m.logos?.length > 1 ? 'method-logo-cards' : ''} ${m.cash ? 'method-logo-cash' : ''}`} aria-hidden="true">
                  {m.logos ? m.logos.map((src) => <img key={src} src={src} alt="" />) : <IconCash size={30} width={1.8} />}
                </span>
                <span className="method-text">
                  <strong>{m.label || (m.cash ? t.cash : t.debitCard)}</strong>
                  <span>{m.soon ? (m.id === 'card' ? 'Visa · Mastercard' : t.comingSoonSub) : m.wallet ? t.qrOrNumber : m.cash ? t.cashSub : t.cardReader}</span>
                </span>
                {m.soon && <span className="method-badge">Very soon</span>}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-outline pay-cancel" onClick={() => { cancelCurrent(); actions.reset(); }}>{t.cancelOrder}</button>
        </section>

        <section className="card pay-panel">
          {isWallet && (
            <div className="segmented" role="group" aria-label={methodLabel}>
              <button type="button" className={mode === 'qr' ? 'seg-on' : ''} aria-pressed={mode === 'qr'} onClick={() => setMode('qr')}>
                <IconQr size={22} />{t.scanQr}
              </button>
              <button type="button" className={mode === 'phone' ? 'seg-on' : ''} aria-pressed={mode === 'phone'} onClick={() => setMode('phone')}>
                <IconPhone size={22} />{t.typeNumber}
              </button>
            </div>
          )}

          {isWallet && mode === 'qr' && (
            <div className="qr-wrap">
              <div className={`qr-box ${payment?.live ? 'qr-live' : ''}`} role="img" aria-label={`QR ${methodLabel}`}>
                {payment?.live ? <PayQr data={payment.qrData} label={methodLabel} /> : (
                  <>
                    <IconQr size={72} width={1.2} />
                    <span>{payment?.qrData ? `QR ${methodLabel}` : '…'}</span>
                  </>
                )}
              </div>
              <div className="qr-text">
                <h2>{payment?.live ? t.scanCamera(methodLabel) : t.scanTitle(methodLabel)}</h2>
                <p>{t.scanHint(formatHTG(total))}</p>
              </div>
            </div>
          )}

          {isWallet && mode === 'phone' && payment?.live && (
            <div className="qr-wrap">
              <div className="qr-box qr-live" role="img" aria-label={`QR ${methodLabel}`}><PayQr data={payment.qrData} label={methodLabel} /></div>
              <div className="qr-text">
                <h2>{payment.smsSent ? t.smsSentTitle(formattedPhone) : t.smsFallbackTitle}</h2>
                <p>{payment.smsSent ? t.smsSentHint : t.scanCamera(methodLabel)}</p>
                <button type="button" className="link-btn" onClick={() => { cancelCurrent(); setPhase('idle'); }}>{t.changeNumber}</button>
              </div>
            </div>
          )}

          {isWallet && mode === 'phone' && !payment?.live && (
            <div className="phone-wrap">
              <div className="phone-form">
                <label htmlFor="phone">{t.typeYourNumber(methodLabel)}</label>
                <input
                  id="phone"
                  className="phone-input"
                  inputMode="none"
                  placeholder={t.phoneDigits}
                  value={formattedPhone}
                  onChange={(e) => { setError(''); setPhone(e.target.value.replace(/\D/g, '').slice(0, 8)); }}
                />
                <button type="button" className="btn btn-dark" onClick={sendPhone} disabled={phase === 'starting' || phase === 'waiting'}>
                  {t.sendRequest}
                </button>
                <p className="hint">{t.phoneHint}</p>
              </div>
              <Keypad
                className="keypad-fill"
                onDigit={(d) => { setError(''); setPhone((p) => (p.length < 8 ? p + d : p)); }}
                onBackspace={() => setPhone((p) => p.slice(0, -1))}
                onClear={() => setPhone('')}
                clearLabel={t.clear}
                eraseAria={t.erase}
                clearAria={t.clearAll}
              />
            </div>
          )}

          {isCash && (
            <div className="card-wrap">
              <div className="card-icon"><IconCash size={76} width={1.6} /></div>
              <h2>{t.cashTitle}</h2>
              <p>{t.cashHint}</p>
              <button type="button" className="btn btn-primary btn-lg cash-btn" onClick={submitCash} disabled={phase === 'submitting'}>{t.cashConfirm}</button>
            </div>
          )}

          {!isWallet && !isCash && (
            <div className="card-wrap">
              <div className="card-icon"><IconCard size={76} width={1.6} /></div>
              <h2>{t.insertCard}</h2>
              <p>{t.insertCardHint}</p>
            </div>
          )}

          <div className="pay-status" aria-live="polite">
            {error && <span className="error"><IconAlert size={20} />{error}</span>}
            {!error && phase === 'starting' && <span><IconClock size={20} />{t.preparing}</span>}
            {!error && phase === 'waiting' && (
              <>
                <span><IconClock size={20} />{t.waiting}</span>
                {connector.DEMO_MODE && !payment?.live && (
                  <button type="button" className="link-btn" onClick={() => connector.simulatePaid(payment.paymentId)}>{t.demoConfirm}</button>
                )}
              </>
            )}
            {!error && phase === 'submitting' && <span><IconClock size={20} />{t.sendingOrder}</span>}
            {phase === 'failed' && (
              <>
                <span className="error"><IconAlert size={20} />{t.paymentFailed}</span>
                <button type="button" className="link-btn" onClick={() => (method === 'card' || mode === 'qr' ? begin({ method, mode: method === 'card' ? undefined : 'qr' }) : setPhase('idle'))}>{t.tryAgain}</button>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
