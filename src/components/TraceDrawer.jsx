import { useEffect, useRef } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi } from '../lib/useApi.js';
import { useAppState } from '../lib/state.jsx';
import { amount, dateLabel } from '../lib/format.js';
import { Badge, ErrorState, LoadingBlock, SourceTag, typeLabel } from './ui.jsx';

const ORDER = ['sap', 'tally', 'bank'];
const COL_TITLE = { sap: 'SAP invoice', tally: 'Tally voucher', bank: 'Bank line' };

function idOf(source, r) {
  return source === 'sap' ? r.document_no : source === 'tally' ? r.voucher_no : r.txn_id;
}

/** The fields a finance person needs to recognise a record. */
function RecordFields({ source, r }) {
  const rows = source === 'sap'
    ? [['Type', r.document_type], ['Party', r.party_master_name ?? r.party_name], ['Reference', r.reference], ['Posted', dateLabel(r.posting_date)], ['Net', amount(r.net_amount)], ['GST', amount(r.gst_amount)], ['Gross', amount(r.gross_amount)]]
    : source === 'tally'
      ? [['Type', r.voucher_type], ['Date', dateLabel(r.voucher_date)], ['Ledger', r.party_ledger], ['Narration', r.narration], [r.direction === 'in' ? 'Money in' : 'Money out', amount(r.amount)]]
      : [['Date', dateLabel(r.txn_date)], ['Description', r.description], [r.direction === 'in' ? 'Credit' : 'Debit', amount(r.amount)], ['Balance', amount(r.balance)], ['Category', typeLabel(r.category)]];
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[13px]">
      {rows.filter(([, v]) => v != null && v !== '').map(([k, v]) => (
        <div key={k} className="contents"><dt className="text-slate-500">{k}</dt><dd className="break-words">{v}</dd></div>
      ))}
    </dl>
  );
}

export function TraceContent({ source, id }) {
  const { openTrace } = useAppState();
  const q = useApi(() => api.record(source, id), [source, id]);
  if (q.loading && !q.data) return <LoadingBlock label="Tracing record…" />;
  if (q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  const d = q.data;
  const all = [{ source: d.source, id: d.id, record: d.record, self: true }, ...d.related];
  const bySource = Object.fromEntries(ORDER.map((s) => [s, all.filter((x) => x.source === s)]));
  const excFor = (s, rid) => d.exceptions.find((e) => e.source === s && e.record_id === rid);
  const confirmed = d.links.filter((l) => l.match_type !== 'review');
  const review = d.links.filter((l) => l.match_type === 'review');

  return (
    <div className="space-y-5">
      <div className="grid gap-3 lg:grid-cols-3">
        {ORDER.map((s, col) => (
          <div key={s} className="min-w-0">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-500">
              <SourceTag source={s} /> {COL_TITLE[s]}
              {col < 2 && <ArrowRight className="ml-auto hidden h-4 w-4 text-brand lg:block" aria-hidden="true" />}
            </div>
            {bySource[s].length === 0 && (
              <div className="rounded-lg border border-dashed border-slate-200 p-3 text-[13px] text-slate-400">
                {s === 'sap' ? 'No invoice linked (salary, tax, charges… or not matched)' : s === 'bank' ? 'No bank line linked' : 'No voucher linked'}
              </div>
            )}
            <div className="space-y-2">
              {bySource[s].map((x) => {
                const rid = x.id ?? idOf(s, x.record);
                const exc = excFor(s, rid);
                return (
                  <div key={rid} className={`rounded-lg border p-3 ${x.self ? 'border-brand bg-brand-soft/40' : 'border-slate-200 bg-white'}`}>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      {x.self
                        ? <span className="font-mono text-[13px] font-semibold">{rid}</span>
                        : <button type="button" className="link" onClick={() => openTrace(s, rid)}>{rid}</button>}
                      {exc && <Badge type={exc.exception_type} />}
                    </div>
                    <RecordFields source={s} r={x.record} />
                    {exc && <p className="mt-2 rounded bg-slate-50 p-2 text-[12.5px] text-slate-700">{exc.note}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {d.settlement && (
        <div className="rounded-lg border border-slate-200 p-3 text-[13px]">
          <div className="mb-1 font-semibold">Settlement</div>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <span>TDS rate: <b>{d.settlement.tds_rate_bp == null ? '—' : `${d.settlement.tds_rate_bp / 100}%`}</b></span>
            <span>Cash due after TDS: <b>{amount(d.settlement.expected_cash)}</b></span>
            <span>Cash applied: <b>{amount(d.settlement.cash_applied)}</b></span>
            <span>Settled on: <b>{d.settlement.settled_on ? dateLabel(d.settlement.settled_on) : 'still open'}</b></span>
          </div>
        </div>
      )}

      <div>
        <h3 className="mb-2 text-sm font-semibold">Why these records are linked</h3>
        {confirmed.length === 0 && <p className="text-[13px] text-slate-500">This record has no confirmed link.</p>}
        <ul className="space-y-2">
          {confirmed.map((l) => (
            <li key={`${l.left_id}-${l.right_id}`} className="rounded-lg border border-slate-200 p-3 text-[13px]">
              <div className="flex flex-wrap items-center gap-2">
                <SourceTag source={l.left_source} /><span className="font-mono">{l.left_id}</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <SourceTag source={l.right_source} /><span className="font-mono">{l.right_id}</span>
                <Badge type={l.match_type}>{l.match_type} · {Number(l.confidence).toFixed(2)}</Badge>
                <span className="font-mono text-xs text-slate-500">{l.rule}</span>
              </div>
              <p className="mt-1 text-slate-700">{l.reason}{l.allocated_amount != null ? ` · cash applied ${amount(l.allocated_amount)}` : ''}</p>
            </li>
          ))}
        </ul>
        {review.length > 0 && (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-[13px] text-rose-800">
            <b>Needs a person to choose:</b> {review.length} possible link{review.length > 1 ? 's' : ''} ({review.map((l) => (l.left_source === d.source && l.left_id === d.id ? l.right_id : l.left_id)).join(', ')}). {review[0].reason}
          </div>
        )}
      </div>

      {d.raw && (
        <details className="rounded-lg border border-slate-200 p-3 text-[13px]">
          <summary className="cursor-pointer font-semibold">Original CSV row (as received)</summary>
          <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
            {Object.entries(d.raw).filter(([k]) => !['row_hash', 'batch_id', 'loaded_at'].includes(k)).map(([k, v]) => (
              <div key={k} className="contents"><dt className="font-mono text-slate-500">{k}</dt><dd className="break-words font-mono">{v || '—'}</dd></div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}

/** Slide-over panel opened from any record ID in the app (?trace=source:id in the URL). */
export default function TraceDrawer() {
  const { trace, closeTrace } = useAppState();
  const closeRef = useRef(null);
  useEffect(() => {
    if (!trace) return undefined;
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') closeTrace(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [trace, closeTrace]);
  if (!trace) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={`Trace of ${trace.source} ${trace.id}`}>
      <button type="button" className="absolute inset-0 bg-ink/30" aria-label="Close trace" onClick={closeTrace} />
      <div className="relative flex h-full w-full max-w-5xl flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
          <div className="min-w-0">
            <div className="text-xs text-slate-500">Trace: invoice → voucher → bank line</div>
            <h2 className="flex items-center gap-2 truncate text-lg font-semibold"><SourceTag source={trace.source} /> {trace.id}</h2>
          </div>
          <button ref={closeRef} type="button" className="btn px-2" onClick={closeTrace} aria-label="Close"><X className="h-5 w-5" /></button>
        </header>
        <div className="flex-1 overflow-y-auto p-5">
          <TraceContent source={trace.source} id={trace.id} />
        </div>
      </div>
    </div>
  );
}
