import { useCallback, useEffect, useState } from 'react';
import { LIVE, call } from '../services/backend.js';
import { KpiCard, AreaChart, Breakdown, fmtMoney } from './Charts.jsx';
import { finDict } from './i18n.js';
import { TxTable, TxModal, RangeBar, txColumns } from './WalletPage.jsx';
import { downloadCSV, downloadPDF, presetRange, dayLabels } from './exporters.js';

// Finans Super Admin: wallet tout machann yo, demann retrè/rechaj, rejis, ranbousman, ekspòtasyon.
export default function FinancePage({ restaurants }) {
  const t = finDict('ht');
  const lang = 'ht';
  const [preset, setPreset] = useState('d30');
  const [custom, setCustom] = useState(() => { const d = new Date(); const iso = (x) => x.toISOString().slice(0, 10); const f = new Date(d); f.setDate(1); return { from: iso(f), to: iso(d) }; });
  const [data, setData] = useState(null);
  const [sel, setSel] = useState(null);
  const [ledger, setLedger] = useState(null);
  const [open, setOpen] = useState(null);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const { from, to } = presetRange(preset, custom);
  const say = (m) => { setToast(m); clearTimeout(say.t); say.t = setTimeout(() => setToast(null), 2600); };

  const load = useCallback(async () => {
    if (!LIVE) return;
    try {
      setData(await call('super', 'GET', `/admin/finance?from=${from}&to=${to}`));
      if (sel) setLedger(await call('super', 'GET', `/admin/wallet/${sel}/transactions?from=${from}&to=${to}`));
    } catch { /* */ }
  }, [from, to, sel]);
  useEffect(() => { load(); const id = setInterval(load, 6000); return () => clearInterval(id); }, [load]);

  const act = async (fn, msg) => { try { await fn(); say(msg); load(); } catch (e) { say(e.message); } };

  if (!LIVE) return <div className="fc"><div className="fc-alert orange">{t.onlyLive}</div></div>;
  if (!data) return <div className="fc"><p className="fc-hint">…</p></div>;

  const tot = data.totals;
  const outstanding = data.wallets.reduce((a, w) => a + w.outstanding, 0);
  const pendW = data.requests.filter((r) => r.kind === 'withdrawal');
  const labels = dayLabels(from, to, lang);
  const series = (k) => labels.map((_, i) => data.daily.filter((d) => d.day === i).reduce((a, d) => a + d[k], 0));
  const nameOf = (rid) => data.wallets.find((w) => w.restaurantId === rid)?.name || rid;
  const selW = data.wallets.find((w) => w.restaurantId === sel);
  const cols = txColumns(t, lang);
  const exportName = `deat-finans-${sel ? nameOf(sel).replace(/\s+/g, '-') : 'tout'}-${new Date(from).toISOString().slice(0, 10)}_${new Date(to).toISOString().slice(0, 10)}`;
  const walletCols = [
    { label: 'Restoran', value: (w) => w.name }, { label: t.balance, value: (w) => w.balance }, { label: t.available, value: (w) => w.available },
    { label: t.pending, value: (w) => w.pending }, { label: t.outstanding, value: (w) => w.outstanding }, { label: t.creditLimit, value: (w) => w.creditLimit },
    { label: t.totalSales, value: (w) => w.totalSales }, { label: t.totalCommission, value: (w) => w.totalCommission }, { label: t.totalWithdrawals, value: (w) => w.totalWithdrawals },
  ];

  return (
    <div className="fc">
      <RangeBar t={t} preset={preset} setPreset={setPreset} custom={custom} setCustom={setCustom} extra={(
        <>
          <span className="fc-live">{t.live}</span>
          <button type="button" className="fc-btn" onClick={() => downloadCSV(`${exportName}.csv`, sel ? cols : walletCols, sel ? ledger?.transactions || [] : data.wallets)}>CSV</button>
          <button type="button" className="fc-btn" onClick={() => downloadPDF(`${exportName}.pdf`, sel
            ? { title: `Rejis wallet · ${nameOf(sel)}`, subtitle: `${new Date(from).toLocaleDateString('fr-FR')} → ${new Date(to).toLocaleDateString('fr-FR')}`, summary: [{ label: t.balance, value: `${fmtMoney(selW?.balance || 0)} HTG` }, { label: t.totalCommission, value: `${fmtMoney(selW?.totalCommission || 0)} HTG` }], columns: cols, rows: ledger?.transactions || [] }
            : { title: 'Rapò finansye D-eat', subtitle: `${new Date(from).toLocaleDateString('fr-FR')} → ${new Date(to).toLocaleDateString('fr-FR')}`, summary: [{ label: 'Lavant brit', value: `${fmtMoney(tot.gross)} HTG` }, { label: 'Komisyon D-eat', value: `${fmtMoney(tot.commission + tot.fees)} HTG` }, { label: 'Dèt machann', value: `${fmtMoney(outstanding)} HTG` }], columns: walletCols, rows: data.wallets })}>PDF</button>
        </>
      )} />

      <div className="fc-grid4">
        <KpiCard label="Lavant brit" value={tot.gross} badge={`${tot.n}`} badgeTone="neutral" hint="kòmand peye" />
        <KpiCard label="Komisyon D-eat" value={tot.commission + tot.fees} tone="green" hint={`dont ${fmtMoney(tot.fees)} HTG frè peman`} />
        <KpiCard label="Dèt machann yo" value={outstanding} tone={outstanding ? 'red' : undefined} hint={`${data.wallets.filter((w) => w.outstanding).length} wallet negatif`} />
        <KpiCard label="Retrè an atant" value={pendW.reduce((a, r) => a + r.amount, 0)} badge={`${pendW.length} demann`} badgeTone="neutral" hint="ap tann apwobasyon" />
      </div>

      <div className="fc-grid2">
        <AreaChart title="Lavant ak komisyon" subtitle="Lavant brit ak komisyon D-eat pa jou" labels={labels} series={[{ name: 'Lavant brit', color: '#FF5500', values: series('gross') }, { name: 'Komisyon D-eat', color: '#98A2B3', values: series('commission') }]} />
        <Breakdown title="Kiyès ki resevwa lajan an" rows={[{ label: 'D-eat resevwa', value: tot.deatCollected, color: '#FF5500' }, { label: 'Machann resevwa', value: tot.merchantCollected, color: '#98A2B3' }]} />
      </div>

      {data.requests.length > 0 && (
        <section className="fc-card fc-table-card">
          <div className="fc-table-head"><h2>Demann ki ap tann</h2><span className="fc-count">{data.requests.length}</span></div>
          <div className="fc-table-wrap">
            <table className="fc-table">
              <thead><tr><th>Restoran</th><th>Kalite</th><th className="num">Montan</th><th>Metòd</th><th>Kont</th><th>Dat</th><th /></tr></thead>
              <tbody>
                {data.requests.map((r) => (
                  <tr key={r.id} style={{ cursor: 'default' }}>
                    <td><b>{nameOf(r.restaurantId)}</b></td>
                    <td>{t.requestKinds[r.kind]}</td>
                    <td className={`num ${r.kind === 'recharge' ? 'fc-plus' : 'fc-minus'}`}>{fmtMoney(r.amount)} HTG</td>
                    <td>{r.method}</td><td>{r.account || '—'}</td>
                    <td>{new Date(r.createdAt).toLocaleString('fr-FR')}</td>
                    <td className="num">
                      <button type="button" className="fc-btn sm green" onClick={() => act(() => call('super', 'POST', `/admin/requests/${r.id}/approve`, {}), 'Demann lan apwouve.')}>Apwouve</button>{' '}
                      <button type="button" className="fc-btn sm red" onClick={() => act(() => call('super', 'POST', `/admin/requests/${r.id}/reject`, {}), 'Demann lan refize.')}>Refize</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="fc-card fc-table-card">
        <div className="fc-table-head"><h2>Wallet machann yo</h2><span className="fc-count">{data.wallets.length}</span></div>
        <div className="fc-table-wrap">
          <table className="fc-table">
            <thead><tr><th>Restoran</th><th className="num">{t.balance}</th><th className="num">{t.pending}</th><th className="num">{t.outstanding}</th><th className="num">{t.creditLimit}</th><th className="num">{t.totalSales}</th><th className="num">{t.totalCommission}</th><th>{t.status}</th><th /></tr></thead>
            <tbody>
              {data.wallets.map((w) => (
                <tr key={w.restaurantId} onClick={() => setSel(w.restaurantId)} style={sel === w.restaurantId ? { background: '#FFF6F1' } : undefined}>
                  <td><b>{w.name}</b><br /><small style={{ color: '#667085' }}>{w.zone}</small></td>
                  <td className={`num ${w.balance < 0 ? 'fc-minus' : w.balance > 0 ? 'fc-plus' : ''}`}>{fmtMoney(w.balance)}</td>
                  <td className="num">{fmtMoney(w.pending)}</td>
                  <td className={`num ${w.outstanding ? 'fc-minus' : ''}`}>{fmtMoney(w.outstanding)}</td>
                  <td className="num">{fmtMoney(w.creditLimit)}</td>
                  <td className="num">{fmtMoney(w.totalSales)}</td>
                  <td className="num">{fmtMoney(w.totalCommission)}</td>
                  <td><span className={`fc-pill ${w.directPaymentsBlocked ? 'blocked' : w.balance < 0 ? 'pending' : 'ok'}`}>{w.directPaymentsBlocked ? 'Limit rive' : w.balance < 0 ? 'Negatif' : 'OK'}</span></td>
                  <td className="num" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="fc-btn sm" onClick={() => setModal({ kind: 'limit', w })}>Limit kredi</button>{' '}
                    <button type="button" className="fc-btn sm" onClick={() => setModal({ kind: 'adjust', w })}>Ajisteman</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {sel && ledger && (
        <TxTable t={t} lang={lang} txs={ledger.transactions} onOpen={setOpen} title={`Rejis wallet · ${nameOf(sel)}`} actions={<button type="button" className="fc-btn sm" onClick={() => { setSel(null); setLedger(null); }}>Fèmen</button>} />
      )}

      {open && (
        <TxModal t={t} lang={lang} tx={open} onClose={() => setOpen(null)}>
          {open.orderId && ['sale_credit', 'commission_debit'].includes(open.type) && open.status === 'completed' && (
            <div className="fc-modal-foot">
              <button type="button" className="fc-btn" onClick={() => { const id = open.orderId; setOpen(null); act(() => call('super', 'POST', `/admin/orders/${id}/reverse-commission`, { note: 'Komisyon ranvèse pa D-eat' }), 'Komisyon an ranvèse.'); }}>Ranvèse komisyon an</button>
              <button type="button" className="fc-btn red" onClick={() => { const id = open.orderId; setOpen(null); act(() => call('super', 'POST', `/admin/orders/${id}/refund`, { note: 'Ranbousman D-eat' }), 'Kòmand lan ranbouse.'); }}>Ranbouse kòmand lan</button>
            </div>
          )}
        </TxModal>
      )}
      {modal && <AdminMoneyModal modal={modal} onClose={() => setModal(null)} onDone={(m) => { setModal(null); say(m); load(); }} />}
      {toast && <div className="fc-toast">{toast}</div>}
      {restaurants && null}
    </div>
  );
}

function AdminMoneyModal({ modal, onClose, onDone }) {
  const { kind, w } = modal;
  const [value, setValue] = useState(kind === 'limit' ? String(w.creditLimit) : '');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const submit = async () => {
    try {
      if (kind === 'limit') { await call('super', 'PATCH', `/admin/wallet/${w.restaurantId}`, { creditLimit: Number(value) }); onDone('Limit kredi a anrejistre.'); }
      else { await call('super', 'POST', `/admin/wallet/${w.restaurantId}/adjust`, { amount: Number(value), note }); onDone('Ajisteman an anrejistre nan rejis la.'); }
    } catch (e) { setError(e.message); }
  };
  return (
    <div className="fc-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fc-modal" role="dialog" aria-modal="true">
        <div className="fc-modal-head"><h2>{kind === 'limit' ? `Limit kredi · ${w.name}` : `Ajisteman · ${w.name}`}</h2><button type="button" className="fc-x" onClick={onClose} aria-label="Fèmen">✕</button></div>
        {kind === 'limit' ? (
          <>
            <label className="fc-field"><span>Limit kredi (HTG)</span><input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} /></label>
            <p className="fc-hint">Machann nan ka desann jiska −{fmtMoney(Number(value) || 0)} HTG. Lè l rive la, peman dirèk yo (kach, MonCash pa l) bloke sou kiosk la jiskaske l rechaje oswa fè lavant dijital.</p>
          </>
        ) : (
          <>
            <label className="fc-field"><span>Montan (HTG, mete − pou yon debi)</span><input value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d-]/g, ''))} placeholder="-250" /></label>
            <label className="fc-field"><span>Rezon (obligatwa)</span><textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Egz. korije yon erè" /></label>
            <p className="fc-hint">Ajisteman an se yon nouvo liy nan rejis la. Li pa efase ni chanje okenn lòt tranzaksyon.</p>
          </>
        )}
        {error && <p className="fc-error">{error}</p>}
        <div className="fc-modal-foot"><button type="button" className="fc-btn" onClick={onClose}>Anile</button><button type="button" className="fc-btn primary" disabled={!value || (kind === 'adjust' && !note.trim())} onClick={submit}>Anrejistre</button></div>
      </div>
    </div>
  );
}
