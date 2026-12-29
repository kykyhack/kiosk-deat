import { useEffect, useState } from 'react';
import { useOrder } from '../state/OrderContext.jsx';
import { IconCheck, IconCash } from '../components/Icons.jsx';
import { formatHTG } from '../i18n.js';
import * as connector from '../services/connector.js';

const RETURN_SECONDS = 20;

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

  // Chak fwa kliyan an manyen ekran an, nou bay li plis tan.
  const keepAlive = () => setSecs(RETURN_SECONDS);

  const sendSms = async () => {
    if (phone.replace(/\D/g, '').length < 8) return;
    await connector.registerSms(r.orderId, phone);
    setSmsSent(true);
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
        <div className={`check-badge ${r.cash ? 'cash' : ''}`}>{r.cash ? <IconCash size={50} width={2.2} /> : <IconCheck size={50} width={2.6} />}</div>
        <div>
          {r.cash ? (
            <>
              <h1>{t.cashDoneTitle1}<br />{t.cashDoneTitle2}</h1>
              <p className="muted">{t.cashDoneText} {t.total}: {formatHTG(r.total)}</p>
            </>
          ) : (
            <>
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
                <button type="button" className="btn btn-primary" onClick={sendSms}>{t.send}</button>
              </div>
            </>
          )}
        </div>

        <div className="confirm-foot">
          <button type="button" className="btn btn-outline btn-lg" onClick={actions.reset}>{t.done}</button>
          <span className="muted">{t.backHome(Math.max(secs, 0))}</span>
        </div>
      </section>
    </main>
  );
}
