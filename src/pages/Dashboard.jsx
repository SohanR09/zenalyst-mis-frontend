import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CircleAlert, CircleCheck, Download, RotateCw, Scale } from 'lucide-react';
import { api, exportUrl } from '../lib/api.js';
import { useApi } from '../lib/useApi.js';
import { useAppState } from '../lib/state.jsx';
import { dateLabel, dateTimeLabel, inr, int, monthEnd, monthLabel } from '../lib/format.js';
import { Badge, Card, DataTable, DownloadButton, Empty, ErrorState, LoadingBlock, PageHeader, RecordLink, Segmented, typeLabel } from '../components/ui.jsx';
import { KpiCard, LinkMix, TopVendors, TrendChart } from '../components/charts.jsx';

const EXC_TYPES = ['', 'unmatched', 'duplicate', 'amount_mismatch', 'needs_review'];
const DASH_ROWS = 10; // the dashboard shows the first rows; the Exceptions page has them all

export default function Dashboard() {
  const { month, months } = useAppState();
  const q = useApi(() => (month ? api.dashboard(month) : Promise.resolve(null)), [month]);
  const run = useApi(() => api.latestRun(), []);
  const brs = useApi(() => (month ? api.brs(month) : Promise.resolve(null)), [month]);
  const [excType, setExcType] = useState('');

  const d = q.data;
  const prev = useMemo(() => {
    if (!d) return null;
    const i = d.trend.findIndex((t) => t.month === d.month);
    return i > 0 ? d.trend[i - 1] : null;
  }, [d]);

  if (!month) return q.loading ? <LoadingBlock className="h-80" /> : <Empty title="No reconciliation run yet" hint='Run "npm run seed" in the backend, or start a run from Runs & data quality.' />;
  if (q.error && !d) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!d) return <LoadingBlock className="h-80" label="Loading the dashboard…" />;

  const m = d.mis;
  const p = (k) => (prev ? prev[k] : null);
  const counts = d.exceptions.by_type;
  const excAll = d.exception_list.filter((e) => !excType || e.exception_type === excType);
  const excTotal = excType ? (counts[excType] ?? 0) : d.exceptions.total;
  const excRows = excAll.slice(0, DASH_ROWS);

  return (
    <div className={q.loading ? 'opacity-70 transition-opacity' : ''}>
      <PageHeader
        title={`MIS · ${monthLabel(d.month)}`}
        subtitle={`Figures for ${dateLabel(`${d.month}-01`)} to ${dateLabel(monthEnd(d.month))}, from reconciliation run #${d.run_id}${run.data?.finished_at ? ` (${dateTimeLabel(run.data.finished_at)})` : ''}. They are the same numbers as output/mis_summary.json.`}
        actions={<button type="button" className="btn" onClick={q.reload} title="Reload the figures from the API"><RotateCw className="h-4 w-4" />Refresh</button>}
      />

      <section aria-labelledby="dl-title" className="card mb-4 p-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="dl-title" className="flex items-center gap-2 text-base font-semibold"><Download className="h-4 w-4 text-brand-dark" aria-hidden="true" />Download the output files for {monthLabel(d.month)}</h2>
          <p className="text-xs text-slate-500">Click a file to save it. They are rebuilt from the database, so they match this dashboard exactly.</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-4">
          <DownloadButton file="matches.csv" href={exportUrl('matches.csv', { month: d.month })} caption={`Every link for ${monthLabel(d.month, 'short')} (SAP→Tally→bank)`} />
          <DownloadButton file="exceptions.csv" href={exportUrl('exceptions.csv', { month: d.month })} caption={`${d.exceptions.total} records to check in ${monthLabel(d.month, 'short')}`} />
          <DownloadButton file="mis_summary.json" href={exportUrl('mis_summary.json')} caption={`MIS figures for all ${months.length} months`} />
          <DownloadButton file="bank_reconciliation.csv" href={exportUrl('bank_reconciliation.csv', { month: d.month })} caption={`Books vs bank on ${dateLabel(monthEnd(d.month))}`} />
        </div>
      </section>

      <section aria-label="MIS figures" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Revenue" value={m.revenue} prev={p('revenue')} hint="Net amount (before GST) of SAP sales invoices posted in the month" sub="Net of GST, sales posted" />
        <KpiCard label="Expenses" value={m.expenses} prev={p('expenses')} goodWhenUp={false} hint="Net amount of SAP purchase invoices posted in the month" sub="Net of GST, purchases posted" />
        <KpiCard label="Net cash flow" value={m.net_cash_flow} prev={p('net_cash_flow')} hint="Bank credits minus bank debits in the month" sub="Bank credits − debits" />
        <KpiCard label="Closing bank balance" value={m.closing_bank_balance} prev={p('closing_bank_balance')} hint="Balance on the last bank line of the month" sub="Last bank line of the month" />
        <KpiCard label="Receivables outstanding" value={m.receivables_outstanding} prev={p('receivables_outstanding')} goodWhenUp={false} hint="Gross amount of sales invoices not fully received by month end" sub="Gross, not fully received" />
        <KpiCard label="Payables outstanding" value={m.payables_outstanding} prev={p('payables_outstanding')} goodWhenUp={false} hint="Gross amount of purchase invoices not fully paid by month end" sub="Gross, not fully paid" />
        <KpiCard label="Unreconciled bank lines" value={m.unreconciled_count} prev={p('unreconciled_count')} goodWhenUp={false} format={int}
          hint="Bank lines with no link to the books by month end" sub={`Amount ${inr(m.unreconciled_amount)}`}
          accent={<Link className="inline-flex items-center gap-0.5 text-xs font-medium text-sap hover:underline" to={`/bank?month=${d.month}&status=unreconciled`}>View lines<ArrowRight className="h-3.5 w-3.5" /></Link>} />
        <KpiCard label="Exceptions this month" value={d.exceptions.total} format={int} hint="Records flagged for the accounts team"
          sub={Object.entries(counts).map(([k, v]) => `${v} ${typeLabel(k)}`).join(' · ') || 'none'}
          accent={<Link className="inline-flex items-center gap-0.5 text-xs font-medium text-sap hover:underline" to={`/exceptions?month=${d.month}`}>View list<ArrowRight className="h-3.5 w-3.5" /></Link>} />
      </section>

      <BrsStrip q={brs} month={d.month} />

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card title={`Trend across ${months.length} months`} subtitle="Selected month in full colour">
          <TrendChart trend={d.trend} month={d.month} />
        </Card>
        <Card title="Top 5 vendors" subtitle="By net purchase amount posted this month">
          <TopVendors vendors={m.top_5_vendors} />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card title="Reconciliation this month" subtitle="Links whose voucher or bank line is dated in the month"
          actions={<Link className="text-sm text-sap hover:underline" to={`/matches?month=${d.month}`}>All links</Link>}>
          <LinkMix rows={d.matches} />
          <p className="mt-4 text-xs leading-relaxed text-slate-500">Exact: reference or same amount, party and date. Fuzzy: party + amount net of TDS, split payments, small differences. Review: equally likely candidates, left for a person.</p>
        </Card>

        <Card title="Exceptions" subtitle={`${d.exceptions.total} records need attention in ${monthLabel(d.month)}`} bodyClass="p-0"
          actions={(
            <>
              <Segmented label="Exception type" value={excType} onChange={setExcType}
                options={EXC_TYPES.map((t) => ({ value: t, label: t ? `${typeLabel(t)} (${counts[t] ?? 0})` : `All (${d.exceptions.total})` }))} />
              <Link className="btn" to={`/exceptions?month=${d.month}`}>Open list</Link>
            </>
          )}>
          <DataTable
            rows={excRows}
            rowKey={(r) => `${r.source}:${r.record_id}`}
            empty={<Empty title="No exceptions" hint="Every record this month is linked or simply unpaid." />}
            columns={[
              { key: 'type', header: 'Type', render: (r) => <Badge type={r.exception_type} /> },
              { key: 'rec', header: 'Record', render: (r) => <RecordLink source={r.source} id={r.record_id} /> },
              { key: 'date', header: 'Date', render: (r) => <span className="whitespace-nowrap">{dateLabel(r.record_date)}</span> },
              { key: 'note', header: 'What to do', render: (r) => <span className="text-slate-700">{r.note}</span> },
            ]}
          />
          {excTotal > excRows.length && (
            <div className="border-t border-slate-100 px-4 py-3 text-sm">
              Showing {excRows.length} of {excTotal}.{' '}
              <Link className="font-medium text-sap hover:underline" to={`/exceptions?month=${d.month}${excType ? `&type=${excType}` : ''}`}>See all {excTotal} on the Exceptions page</Link>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

/** Book balance -> items -> bank balance at a glance, with the check result and a link to the full statement. */
function BrsStrip({ q, month }) {
  const s = q.data;
  const to = `/bank-reconciliation?month=${month}`;
  return (
    <section aria-labelledby="brs-title" className="card mt-4 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="brs-title" className="flex items-center gap-2 text-base font-semibold"><Scale className="h-4 w-4 text-sap" aria-hidden="true" />Bank reconciliation on {s?.as_of ? dateLabel(s.as_of) : '…'}</h2>
        <Link className="inline-flex items-center gap-1 text-sm font-medium text-sap hover:underline" to={to}>Open statement<ArrowRight className="h-4 w-4" /></Link>
      </div>
      {q.error && !s ? <p className="text-sm text-rose-700">Could not load the statement: {q.error.message}</p>
        : !s ? <p className="text-sm text-slate-500">Loading…</p>
          : s.status !== 'ok' ? <p className="text-sm text-amber-800">{s.message}</p>
            : (
              <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr_auto]">
                <div><div className="text-xs text-slate-500">Balance as per books</div><div className="font-display text-lg font-bold tabular-nums">{inr(s.book_balance)}</div></div>
                <span className="hidden text-slate-300 sm:block">+</span>
                <div><div className="text-xs text-slate-500">{int(s.items.length)} reconciling items</div><div className="font-display text-lg font-bold tabular-nums">{s.items_total < 0 ? '−' : '+'}{inr(Math.abs(s.items_total))}</div></div>
                <span className="hidden text-slate-300 sm:block">=</span>
                <div><div className="text-xs text-slate-500">Balance as per bank</div><div className="font-display text-lg font-bold tabular-nums">{inr(s.bank_balance)}</div></div>
                <Link to={to} className={`inline-flex items-center gap-1.5 justify-self-start rounded-full border px-3 py-1 text-sm font-medium sm:justify-self-end ${s.check_ok ? 'border-brand/30 bg-brand-soft text-brand-dark' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
                  {s.check_ok ? <CircleCheck className="h-4 w-4" aria-hidden="true" /> : <CircleAlert className="h-4 w-4" aria-hidden="true" />}
                  {s.check_ok ? 'Reconciled' : `${inr(Math.abs(s.unexplained))} unexplained`}
                </Link>
              </div>
            )}
    </section>
  );
}
