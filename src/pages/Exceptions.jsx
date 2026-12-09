import { useState } from 'react';
import { api, exportUrl } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/useApi.js';
import { useAppState, useQueryParam } from '../lib/state.jsx';
import { dateLabel, monthLabel } from '../lib/format.js';
import { Badge, Card, DataTable, Empty, PageHeader, Pagination, RecordLink, Segmented, Select, typeLabel } from '../components/ui.jsx';

const TYPES = ['unmatched', 'duplicate', 'amount_mismatch', 'needs_review'];
const HELP = {
  unmatched: 'No partner record: a bank line not in the books, a voucher not on the statement, or a trade voucher with no SAP invoice.',
  duplicate: 'The later copy of a voucher entered twice, or an SAP bill posted twice.',
  amount_mismatch: 'Linked, but the amounts differ (typo, or bank charges deducted). Reported on the Tally voucher.',
  needs_review: 'The engine could not choose safely, so a person has to decide.',
};
const LIMIT = 50;

export default function Exceptions() {
  const { month } = useAppState();
  const [scope, setScope] = useQueryParam('scope', 'month');
  const [type, setType] = useQueryParam('type');
  const [source, setSource] = useQueryParam('source');
  const [page, setPage] = useQueryParam('page', '1');
  const [search, setSearch] = useState('');
  const term = useDebounced(search);

  const m = scope === 'month' ? month : null;
  const summary = useApi(() => api.exceptionSummary(m), [m]);
  const q = useApi(() => api.exceptions({ month: m, type, source, search: term, page, limit: LIMIT }), [m, type, source, term, page]);
  const byType = summary.data?.by_type ?? {};

  return (
    <div>
      <PageHeader title="Exceptions"
        subtitle="Every record that is not cleanly linked, with a note the accounts team can act on. Each record has at most one exception, the most specific one. Unpaid invoices are not exceptions."
        actions={<a className="btn" href={exportUrl('exceptions.csv', { month: m })} download>Download CSV</a>} />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {TYPES.map((t) => (
          <button key={t} type="button" onClick={() => setType(type === t ? '' : t)} aria-pressed={type === t}
            className={`card p-4 text-left hover:border-slate-300 ${type === t ? 'ring-2 ring-ink' : ''}`}>
            <div className="flex items-center justify-between"><Badge type={t} /><span className="font-display text-2xl font-bold tabular-nums">{byType[t] ?? 0}</span></div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">{HELP[t]}</p>
          </button>
        ))}
      </div>

      <Card bodyClass="p-0" title={m ? `${monthLabel(m)}: ${q.data?.total ?? '…'} exceptions` : `All months: ${q.data?.total ?? '…'} exceptions`}
        actions={(
          <div className="flex flex-wrap items-end gap-2">
            <Segmented label="Period" value={scope} onChange={setScope} options={[{ value: 'month', label: 'Selected month' }, { value: 'all', label: 'All months' }]} />
            <Select id="exc-source" value={source} onChange={setSource} options={[{ value: '', label: 'All sources' }, { value: 'sap', label: 'SAP' }, { value: 'tally', label: 'Tally' }, { value: 'bank', label: 'Bank' }]} />
            <input className="input w-56" placeholder="Search ID or note" value={search} onChange={(e) => { setSearch(e.target.value); setPage('1'); }} aria-label="Search exceptions" />
          </div>
        )}>
        <DataTable rows={q.data?.items} loading={q.loading} error={q.error} onRetry={q.reload}
          rowKey={(r) => `${r.source}:${r.record_id}`}
          empty={<Empty title="No exceptions match" hint="Try another type or the whole period." />}
          columns={[
            { key: 't', header: 'Type', render: (r) => <Badge type={r.exception_type} /> },
            { key: 'r', header: 'Record', render: (r) => <RecordLink source={r.source} id={r.record_id} /> },
            { key: 'd', header: 'Date', render: (r) => <span className="whitespace-nowrap">{dateLabel(r.record_date)}</span> },
            { key: 'n', header: 'Note', render: (r) => r.note },
          ]} />
        {q.data && <Pagination page={Number(page)} limit={LIMIT} total={q.data.total} onPage={(p) => setPage(String(p))} />}
      </Card>
      <p className="mt-3 text-xs text-slate-500">Showing {type ? typeLabel(type) : 'all types'}{source ? ` from ${source}` : ''}. Click a record ID to see its links and why.</p>
    </div>
  );
}
