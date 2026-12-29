import { useCallback, useEffect, useState } from 'react';
import { LIVE, call } from '../services/backend.js';
import { KpiCard, AreaChart, Breakdown, fmtMoney } from './Charts.jsx';
import { finDict, FIN_LANGS } from './i18n.js';
import { downloadCSV, downloadPDF, presetRange, dayLabels } from './exporters.js';

const sv = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
const Ic = ({ d }) => <svg width="18" height="18" viewBox="0 0 24 24" {...sv}><path d={d} /></svg>;
const icons = {
  wallet: 'M4 7a2 2 0 0 1 2-2h11v4M3 8h18v12H3zM16 14h2', up: 'M12 19V5M5 12l7-7 7 7', clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z', card: 'M3 6h18v12H3zM3 10h18',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6', pie: 'M12 3v9h9A9 9 0 1 1 12 3z', out: 'M12 5v14M19 12l-7 7-7-7', download: 'M12 4v11M7 10l5 5 5-5M5 20h14', plus: 'M12 5v14M5 12h14',
};
const METHOD_COLORS = { cash: '#FF5500', moncash: '#F79009', natcash: '#12B76A', card: '#1D2939', other: '#98A2B3' };
const dt = (t, lang) => new Date(t).toLocaleString(lang === 'en' ? 'en-US' : 'fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtMoney(Math.abs(n))}`;

export function useFinLang() {
  const [lang, setLangState] = useState(() => { try { return localStorage.getItem('deat-fin-lang') || 'ht'; } catch { return 'ht'; } });
  const setLang = (l) => { setLangState(l); try { localStorage.setItem('deat-fin-lang', l); } catch { /* */ } };
  return [lang, setLang];
}

/** Tablo tranzaksyon yo (machann + super admin). */
export function TxTable({ t, lang, txs, onOpen, title, actions }) {
  return (
    <section className="fc-card fc-table-card">
      <div className="fc-table-head"><h2>{title || t.history}</h2><span className="fc-count">{txs.length}</span><span className="fc-spacer" />{actions}</div>
      <div className="fc-table-wrap">
        <table className="fc-table">
          <thead>
            <tr>
              <th>{t.txId}</th><th>{t.orderId}</th><th>{t.date}</th><th>{t.type}</th><th>{t.channel}</th><th>{t.method}</th><th>{t.collectedBy}</th>
              <th className="num">{t.gross}</th><th className="num">{t.rate}</th><th className="num">{t.commission}</th><th className="num">{t.walletEffect}</th>
              <th className="num">{t.before}</th><th className="num">{t.after}</th><th>{t.status}</th>
            </tr>
          </thead>
          <tbody>
            {txs.map((x) => (
              <tr key={x.id} onClick={() => onOpen(x)}>
                <td className="mono">{x.id.slice(-10)}</td>
                <td>{x.orderNumber || '—'}</td>
                <td>{dt(x.createdAt, lang)}</td>
                <td>{t.types[x.type] || x.type}</td>
                <td>{x.channel || '—'}</td>
                <td>{x.paymentMethod ? t.methods[x.paymentMethod] || x.paymentMethod : '—'}</td>
                <td>{x.collectedBy ? <span className={`fc-tag ${x.collectedBy}`}>{t.collector[x.collectedBy]}</span> : '—'}</td>
                <td className="num">{x.gross ? fmtMoney(x.gross) : '—'}</td>
                <td className="num">{x.commissionPct ? `${x.commissionPct}%` : '—'}</td>
                <td className="num">{x.commission ? fmtMoney(x.commission + (x.fee || 0)) : '—'}</td>
                <td className={`num ${x.amount >= 0 ? 'fc-plus' : 'fc-minus'}`}>{signed(x.amount)}</td>
                <td className="num">{fmtMoney(x.balanceBefore)}</td>
                <td className="num"><b>{fmtMoney(x.balanceAfter)}</b></td>
                <td><span className={`fc-pill ${x.status}`}>{t.statuses[x.status] || x.status}</span></td>
              </tr>
            ))}
            {txs.length === 0 && <tr><td colSpan={14} className="fc-empty-row">{t.noTx}</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function TxModal({ t, lang, tx, onClose, children }) {
  return (
    <div className="fc-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fc-modal" role="dialog" aria-modal="true">
        <div className="fc-modal-head"><h2>{t.details}</h2><button type="button" className="fc-x" aria-label={t.close} onClick={onClose}>✕</button></div>
        <dl className="fc-dl">
          <div><dt>{t.txId}</dt><dd className="mono">{tx.id}</dd></div>
          <div><dt>{t.type}</dt><dd>{t.types[tx.type] || tx.type}</dd></div>
          <div><dt>{t.date}</dt><dd>{dt(tx.createdAt, lang)}</dd></div>
          {tx.orderNumber && <div><dt>{t.orderId}</dt><dd>{tx.orderNumber}</dd></div>}
          {tx.channel && <div><dt>{t.channel}</dt><dd>{tx.channel}</dd></div>}
          {tx.paymentMethod && <div><dt>{t.method}</dt><dd>{t.methods[tx.paymentMethod] || tx.paymentMethod}</dd></div>}
          {tx.collectedBy && <div><dt>{t.collectedBy}</dt><dd><span className={`fc-tag ${tx.collectedBy}`}>{t.collector[tx.collectedBy]}</span></dd></div>}
          {!!tx.gross && <div><dt>{t.gross}</dt><dd>{fmtMoney(tx.gross)} HTG</dd></div>}
          {!!tx.commission && <div><dt>{t.commission} ({tx.commissionPct}%)</dt><dd className="fc-minus">{fmtMoney(tx.commission)} HTG</dd></div>}
          {!!tx.fee && <div><dt>{t.fee}</dt><dd className="fc-minus">{fmtMoney(tx.fee)} HTG</dd></div>}
          <div className="total"><dt>{t.net}</dt><dd className={tx.amount >= 0 ? 'fc-plus' : 'fc-minus'}>{signed(tx.amount)} HTG</dd></div>
          <div><dt>{t.before}</dt><dd>{fmtMoney(tx.balanceBefore)} HTG</dd></div>
          <div><dt>{t.after}</dt><dd>{fmtMoney(tx.balanceAfter)} HTG</dd></div>
          <div><dt>{t.status}</dt><dd><span className={`fc-pill ${tx.status}`}>{t.statuses[tx.status] || tx.status}</span></dd></div>
          {tx.note && <div><dt>{t.note}</dt><dd>{tx.note}</dd></div>}
          {tx.reversesId && <div><dt>↺</dt><dd className="mono">{tx.reversesId}</dd></div>}
        </dl>
        {children}
      </div>
    </div>
  );
}

export function RangeBar({ t, preset, setPreset, custom, setCustom, extra }) {
  return (
    <div className="fc-toolbar">
      <div className="fc-seg">
        {['today', 'd7', 'd30', 'month', 'custom'].map((p) => <button type="button" key={p} className={preset === p ? 'on' : ''} onClick={() => setPreset(p)}>{t[p]}</button>)}
      </div>
      {preset === 'custom' && (
        <>
          <label className="fc-date"><input type="date" value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} /></label>
          <label className="fc-date"><input type="date" value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} /></label>
        </>
      )}
      <span className="fc-spacer" />
      {extra}
    </div>
  );
}

export function txColumns(t, lang) {
  return [
    { label: t.txId, value: (x) => x.id }, { label: t.orderId, value: (x) => x.orderNumber || '' }, { label: t.date, value: (x) => dt(x.createdAt, lang) },
    { label: t.type, value: (x) => t.types[x.type] || x.type }, { label: t.channel, value: (x) => x.channel || '' }, { label: t.method, value: (x) => x.paymentMethod ? t.methods[x.paymentMethod] || x.paymentMethod : '' },
    { label: t.collectedBy, value: (x) => (x.collectedBy ? t.collector[x.collectedBy] : '') }, { label: t.gross, value: (x) => x.gross || 0 }, { label: t.rate, value: (x) => (x.commissionPct ? `${x.commissionPct}%` : '') },
    { label: t.commission, value: (x) => (x.commission || 0) + (x.fee || 0) }, { label: t.walletEffect, value: (x) => x.amount }, { label: t.before, value: (x) => x.balanceBefore },
    { label: t.after, value: (x) => x.balanceAfter }, { label: t.status, value: (x) => t.statuses[x.status] || x.status },
  ];
}

export default function WalletPage({ restaurantName }) {
  const [lang, setLang] = useFinLang();
  const t = finDict(lang);
  const [preset, setPreset] = useState('d30');
  const [custom, setCustom] = useState(() => { const d = new Date(); const iso = (x) => x.toISOString().slice(0, 10); const f = new Date(d); f.setDate(1); return { from: iso(f), to: iso(d) }; });
  const [data, setData] = useState(null);
  const [txs, setTxs] = useState([]);
  const [open, setOpen] = useState(null);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const { from, to } = presetRange(preset, custom);

  const load = useCallback(async () => {
    if (!LIVE) return;
    try {
      const [w, tx] = await Promise.all([call('merchant', 'GET', `/merchant/wallet?from=${from}&to=${to}`), call('merchant', 'GET', `/merchant/wallet/transactions?from=${from}&to=${to}`)]);
      setData(w); setTxs(tx.transactions);
    } catch { /* */ }
  }, [from, to]);
  useEffect(() => { load(); const id = setInterval(load, 5000); return () => clearInterval(id); }, [load]);
  const say = (m) => { setToast(m); clearTimeout(say.t); say.t = setTimeout(() => setToast(null), 2600); };

  if (!LIVE) return <div className="fc"><div className="fc-alert orange">{t.onlyLive}</div></div>;
  if (!data) return <div className="fc"><p className="fc-hint">…</p></div>;

  const s = data.summary;
  const labels = dayLabels(from, to, lang);
  const serie = (col) => labels.map((_, i) => data.analytics.daily.filter((d) => d.day === i && d.collector === col).reduce((a, d) => a + d.gross, 0));
  const byM = ['cash', 'moncash', 'natcash', 'card', 'other'].map((m) => {
    const rows = data.analytics.byMethod.filter((r) => (r.method || 'other') === m);
    const dv = rows.filter((r) => r.collector === 'deat').reduce((a, r) => a + r.gross, 0);
    const mv = rows.filter((r) => r.collector === 'merchant').reduce((a, r) => a + r.gross, 0);
    return { label: t.methods[m], value: dv + mv, color: METHOD_COLORS[m], sub: `${t.collector.deat} ${fmtMoney(dv)} · ${t.collector.merchant} ${fmtMoney(mv)}` };
  });
  const collectedSplit = [
    { label: t.deatCollected, value: data.analytics.byMethod.filter((r) => r.collector === 'deat').reduce((a, r) => a + r.gross, 0), color: '#FF5500' },
    { label: t.merchantCollected, value: data.analytics.byMethod.filter((r) => r.collector === 'merchant').reduce((a, r) => a + r.gross, 0), color: '#98A2B3' },
  ];
  const exportName = `deat-wallet-${new Date(from).toISOString().slice(0, 10)}_${new Date(to).toISOString().slice(0, 10)}`;
  const cols = txColumns(t, lang);

  return (
    <div className="fc">
      <div className="fc-toolbar">
        <span className="fc-live">{t.live}</span>
        <span className="fc-spacer" />
        <div className="fc-seg">{FIN_LANGS.map((l) => <button type="button" key={l.id} className={lang === l.id ? 'on' : ''} onClick={() => setLang(l.id)}>{l.label}</button>)}</div>
        <button type="button" className="fc-btn" onClick={() => setModal('recharge')}><Ic d={icons.plus} />{t.recharge}</button>
        <button type="button" className="fc-btn primary" disabled={!s.canWithdraw} onClick={() => setModal('withdraw')}><Ic d={icons.out} />{t.withdraw}</button>
      </div>

      {s.balance < 0 && <div className="fc-alert red"><Ic d={icons.alert} /><span>{t.negativeAlert(fmtMoney(s.outstanding))}</span></div>}
      {s.directPaymentsBlocked && <div className="fc-alert orange"><Ic d={icons.alert} /><span>{t.blockedAlert}</span></div>}

      <div className="fc-grid4">
        <KpiCard label={t.balance} value={s.balance} icon={<Ic d={icons.wallet} />} tone={s.balance < 0 ? 'red' : s.balance > 0 ? 'green' : undefined} hint={restaurantName} />
        <KpiCard label={t.available} value={s.available} icon={<Ic d={icons.up} />} hint={`min ${fmtMoney(s.minWithdrawal)} HTG`} />
        <KpiCard label={t.pending} value={s.pending} icon={<Ic d={icons.clock} />} badge={String(s.pendingOrders)} badgeTone="neutral" hint={t.pendingHint(s.pendingOrders)} />
        <KpiCard label={t.outstanding} value={s.outstanding} icon={<Ic d={icons.alert} />} tone={s.outstanding ? 'red' : undefined} badge={`${s.creditUsedPct}%`} badgeTone={s.creditUsedPct >= 100 ? 'down' : 'neutral'} hint={t.creditUsed(s.creditUsedPct)} />
        <KpiCard label={t.creditLimit} value={s.creditLimit} icon={<Ic d={icons.card} />} />
        <KpiCard label={t.totalSales} value={s.totalSales} icon={<Ic d={icons.trend} />} hint={t.ordersCount(s.totalOrders)} />
        <KpiCard label={t.totalCommission} value={s.totalCommission} icon={<Ic d={icons.pie} />} tone="red" />
        <KpiCard label={t.totalWithdrawals} value={s.totalWithdrawals} icon={<Ic d={icons.out} />} />
      </div>

      <RangeBar t={t} preset={preset} setPreset={setPreset} custom={custom} setCustom={setCustom} extra={(
        <>
          <button type="button" className="fc-btn" onClick={() => downloadCSV(`${exportName}.csv`, cols, txs)}><Ic d={icons.download} />{t.csv}</button>
          <button type="button" className="fc-btn" onClick={() => downloadPDF(`${exportName}.pdf`, { title: `${t.walletTitle} · ${restaurantName || ''}`, subtitle: `${new Date(from).toLocaleDateString('fr-FR')} → ${new Date(to).toLocaleDateString('fr-FR')}`, summary: [{ label: t.balance, value: `${fmtMoney(s.balance)} HTG` }, { label: t.totalSales, value: `${fmtMoney(s.totalSales)} HTG` }, { label: t.totalCommission, value: `${fmtMoney(s.totalCommission)} HTG` }, { label: t.totalWithdrawals, value: `${fmtMoney(s.totalWithdrawals)} HTG` }], columns: cols, rows: txs })}><Ic d={icons.download} />{t.pdf}</button>
        </>
      )} />

      <div className="fc-grid2">
        <AreaChart title={t.salesChart} subtitle={t.salesChartSub} labels={labels} series={[{ name: t.deatCollected, color: '#FF5500', values: serie('deat') }, { name: t.merchantCollected, color: '#98A2B3', values: serie('merchant') }]} />
        <Breakdown title={t.byMethod} aside={`${fmtMoney(byM.reduce((a, r) => a + r.value, 0))} HTG`} rows={byM} />
      </div>
      <div className="fc-grid2">
        <Breakdown title={t.collectedBy} rows={collectedSplit} />
        <section className="fc-card fc-break">
          <header><h2>{t.scenario}</h2></header>
          <ul>
            <li><span><i style={{ background: '#98A2B3' }} />{t.scenarioA(data.settings.rates.kiosk)}</span><b /><em /></li>
            <li><span><i style={{ background: '#FF5500' }} />{t.scenarioB(data.settings.rates.kiosk)}</span><b /><em /></li>
            {data.requests.filter((r) => r.status === 'pending').map((r) => (
              <li key={r.id}>
                <span><i style={{ background: '#F79009' }} />{t.requestKinds[r.kind]} · {fmtMoney(r.amount)} HTG · {t.statuses.pending}</span>
                <b>{r.kind === 'recharge' && <button type="button" className="fc-btn sm" onClick={async () => { await call('merchant', 'POST', `/merchant/wallet/recharge/${r.id}/demo-confirm`, {}).catch((e) => say(e.message)); load(); }}>{t.demoConfirm}</button>}</b><em />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <TxTable t={t} lang={lang} txs={txs} onOpen={setOpen} />

      {open && <TxModal t={t} lang={lang} tx={open} onClose={() => setOpen(null)} />}
      {modal && <MoneyModal t={t} kind={modal} summary={s} onClose={() => setModal(null)} onDone={(m) => { setModal(null); say(m); load(); }} />}
      {toast && <div className="fc-toast">{toast}</div>}
    </div>
  );
}

function MoneyModal({ t, kind, summary, onClose, onDone }) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('moncash');
  const [account, setAccount] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setError('');
    try {
      if (kind === 'withdraw') await call('merchant', 'POST', '/merchant/wallet/withdraw', { amount: Number(amount), method, account });
      else await call('merchant', 'POST', '/merchant/wallet/recharge', { amount: Number(amount), method });
      onDone(t.sent);
    } catch (e) { setError(e.message); }
    setBusy(false);
  };
  return (
    <div className="fc-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fc-modal" role="dialog" aria-modal="true">
        <div className="fc-modal-head"><h2>{kind === 'withdraw' ? t.withdraw : t.recharge}</h2><button type="button" className="fc-x" aria-label={t.close} onClick={onClose}>✕</button></div>
        <label className="fc-field"><span>{t.amount}</span><input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} placeholder="1000" /></label>
        <label className="fc-field"><span>{t.method}</span>
          <select value={method} onChange={(e) => setMethod(e.target.value)}><option value="moncash">MonCash</option><option value="natcash">NatCash</option>{kind === 'withdraw' && <option value="bank">Bank</option>}</select>
        </label>
        {kind === 'withdraw' && <label className="fc-field"><span>{t.account}</span><input value={account} onChange={(e) => setAccount(e.target.value)} placeholder="3700 0000" /></label>}
        <p className="fc-hint">{kind === 'withdraw' ? t.withdrawHint(fmtMoney(summary.available), fmtMoney(summary.minWithdrawal)) : t.rechargeHint}</p>
        {error && <p className="fc-error">{error}</p>}
        <div className="fc-modal-foot">
          <button type="button" className="fc-btn" onClick={onClose}>{t.cancel}</button>
          <button type="button" className="fc-btn primary" disabled={busy || !amount} onClick={submit}>{t.confirm}</button>
        </div>
      </div>
    </div>
  );
}
