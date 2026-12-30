import { useEffect, useState } from 'react';
import { useOrder } from '../state/OrderContext.jsx';
import { IconCheck, IconCash } from '../components/Icons.jsx';
import logoMoncash from '../assets/pay/moncash.png';
import { formatHTG } from '../i18n.js';
import * as connector from '../services/connector.js';

const RETURN_SECONDS = 20;
const MAX_SECONDS = 60; // kèlkeswa sa k rive, ekran an tounen nan akèy la apre 1 minit

export default function Confirmation() {
  const { state, t, actions } = useOrder();
  const r = state.result;
  const [secs, setSecs] = useState(RETURN_SECONDS);
  const [phone, setPhone] = useState('');
  const [smsSent, setSmsSent] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setSecs((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (secs <= 0) actions.reset();
  }, [secs, actions]);

  // Limit fiks: menm si kliyan an ap manyen ekran an, nou retounen nan akèy la apre 1 minit.
  useEffect(() => {
    const id = setTimeout(() => actions.reset(), MAX_SECONDS * 1000);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Chak fwa kliyan an manyen ekran an, nou bay li plis tan.
  const keepAlive = () => setSecs(RETURN_SECONDS);

  const [smsError, setSmsError] = useState('');
  const [smsBusy, setSmsBusy] = useState(false);
  const sendSms = async () => {
    if (phone.replace(/\D/g, '').length < 8 || smsBusy) return;
    setSmsBusy(true); setSmsError('');
    try {
      await connector.registerSms(r.orderId, phone);
      setSmsSent(true);
    } catch (e) {
      setSmsError(e?.message || t.smsFail);
    }
    setSmsBusy(false);
    keepAlive();
  };

  if (!r) return null;

  return (
    <main className="screen confirm" onPointerDown={keepAlive}>
      <section className="confirm-left">
        <span className="confirm-label">{t.orderNumber}</span>
        <span className="confirm-number">{r.orderNumber}</span>
        <div className="confirm-chips">
          <span className="chip chip-dark"><span className="avatar avatar-sm" aria-hidden="true">{r.name?.[0]}</span>{r.name}</span>
          {r.table && <span className="chip chip-solid">{t.table} {r.table}</span>}
        </div>
        <span className="confirm-sub">{r.table ? t.bringToTable : t.callName}</span>
      </section>

      <section className="confirm-right">
        {r.cash && <div className="check-badge cash"><IconCash size={50} width={2.2} /></div>}
        <div>
          {r.cash ? (
            <>
              <h1>{t.cashDoneTitle1}<br />{t.cashDoneTitle2}</h1>
              <p className="muted">{t.cashDoneText} {t.total}: {formatHTG(r.total)}</p>
            </>
          ) : (
            <>
              <span className="pay-success"><IconCheck size={18} width={3} />{t.paySuccess}</span>
              <h1>{t.thanks1}<br />{t.thanks2}</h1>
              <p className="muted">{t.paidWith(r.methodLabel, formatHTG(r.total))}</p>
            </>
          )}
          {r.points > 0 && <p className="points-earned">★ {r.cash ? t.accEarnedCash(r.points) : t.accEarned(r.points)}</p>}
        </div>

        <div className="card sms-card">
          {smsSent ? (
            <p className="ok strong">{t.smsSent}</p>
          ) : (
            <>
              <label htmlFor="sms">{t.smsTitle} <span>· {t.optional}</span></label>
              <div className="sms-row">
                <input
                  id="sms"
                  inputMode="numeric"
                  placeholder={t.phonePlaceholder}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, '').slice(0, 12))}
                />
                <button type="button" className="btn btn-primary" onClick={sendSms} disabled={smsBusy}>{smsBusy ? '…' : t.send}</button>
              </div>
              {smsError && <span className="sms-error" role="alert">{smsError}</span>}
            </>
          )}
        </div>

        {!r.cash && r.items?.length > 0 && (
          <div className="card receipt-card">
            <div className="receipt-head">
              <span>{t.receipt}</span>
              <strong>{r.orderNumber}</strong>
              <em>{new Date(r.createdAt || Date.now()).toLocaleString(t.locale || 'fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</em>
            </div>
            <div className="receipt-lines">
              {r.items.map((it, i) => (
                <div className="receipt-line" key={i}>
                  <span><b>{it.qty}×</b> {it.name}{it.detail ? <small>{it.detail}</small> : null}</span>
                  <span>{formatHTG(it.unitPrice * it.qty)}</span>
                </div>
              ))}
            </div>
            <div className="receipt-total"><span>{t.total}</span><strong>{formatHTG(r.total)}</strong></div>
            <div className="receipt-pay">
              {r.method === 'moncash' && <img src={logoMoncash} alt="" />}
              <span>{r.methodLabel}{r.paymentRef ? <small>Ref. {r.paymentRef}</small> : null}</span>
              <em>{t.paidBadge}</em>
            </div>
          </div>
        )}

        <div className="confirm-foot">
          <button type="button" className="btn btn-outline btn-lg" onClick={actions.reset}>{t.done}</button>
          <span className="muted">{t.backHome(Math.max(secs, 0))}</span>
        </div>
      </section>
    </main>
  );
}
