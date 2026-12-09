import { useState } from 'react';
import { api } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/useApi.js';
import { useAppState, useQueryParam } from '../lib/state.jsx';
import { amount, dateLabel, monthEnd, monthLabel } from '../lib/format.js';
import { Badge, Card, DataTable, Empty, PageHeader, Pagination, RecordLink, Segmented } from '../components/ui.jsx';

const LIMIT = 50;

export default function Invoices() {
  const { month } = useAppState();
  const [type, setType] = useQueryParam('type');
  const [status, setStatus] = useQueryParam('status');
  const [posted, setPosted] = useQueryParam('posted', 'any');
  const [page, setPage] = useQueryParam('page', '1');
  const [search, setSearch] = useState('');
  const [party, setParty] = useState('');
  const term = useDebounced(search);
  const partyTerm = useDebounced(party);
  const asOf = month ? monthEnd(month) : null;
  const q = useApi(() => (asOf ? api.invoices({ type, status, as_of: asOf, month: posted === 'month' ? month : null, search: term, party: partyTerm, page, limit: LIMIT }) : Promise.resolve(null)),
    [type, status, asOf, posted, month, term, partyTerm, page]);

  return (
    <div>
      <PageHeader title="Invoices (SAP)"
        subtitle={`Status as at ${dateLabel(asOf)}, the end of ${monthLabel(month)}. "Settled" means vouchers dated by then cover the gross amount less TDS. Open and part-paid invoices posted by month end make up receivables (sales) and payables (purchases).`} />
      <Card bodyClass="p-0" title={`${q.data?.total ?? '…'} invoices`}
        actions={(
          <div className="flex flex-wrap items-end gap-2">
            <Segmented label="Invoice type" value={type} onChange={setType} options={[{ value: '', label: 'All' }, { value: 'sales', label: 'Sales' }, { value: 'purchase', label: 'Purchases' }]} />
            <Segmented label="Status" value={status} onChange={setStatus} options={[{ value: '', label: 'Any status' }, { value: 'open', label: 'Open' }, { value: 'part_paid', label: 'Part paid' }, { value: 'settled', label: 'Settled' }]} />
            <Segmented label="Posting date" value={posted} onChange={setPosted} options={[{ value: 'any', label: 'Posted any time' }, { value: 'month', label: `Posted in ${monthLabel(month, 'short')}` }]} />
            <input className="input w-44" placeholder="Party name or code" value={party} onChange={(e) => { setParty(e.target.value); setPage('1'); }} aria-label="Filter by party" />
            <input className="input w-44" placeholder="Doc no or reference" value={search} onChange={(e) => { setSearch(e.target.value); setPage('1'); }} aria-label="Search invoices" />
          </div>
        )}>
        <DataTable rows={q.data?.items} loading={q.loading} error={q.error} onRetry={q.reload} rowKey={(r) => r.document_no}
          empty={<Empty title="No invoices match" />}
          columns={[
            { key: 'doc', header: 'Document', render: (r) => <RecordLink source="sap" id={r.document_no} showTag={false} /> },
            { key: 'type', header: 'Type', render: (r) => <span className="capitalize">{r.document_type}</span> },
            { key: 'party', header: 'Party', render: (r) => <span>{r.party_name}<span className="block text-xs text-slate-400">{r.party_code}</span></span> },
            { key: 'ref', header: 'Reference', render: (r) => <span className="font-mono text-xs">{r.reference}</span> },
            { key: 'posted', header: 'Posted', render: (r) => <span className="whitespace-nowrap">{dateLabel(r.posting_date)}</span> },
            { key: 'gross', header: 'Gross', num: true, render: (r) => amount(r.gross_amount) },
            { key: 'due', header: 'Cash due (after TDS)', num: true, render: (r) => (r.expected_cash == null ? '—' : amount(r.expected_cash)) },
            { key: 'cash', header: 'Cash applied', num: true, render: (r) => amount(r.cash_applied) },
            { key: 'status', header: 'Status', render: (r) => <span className="flex flex-col items-start gap-0.5"><Badge type={r.status} />{r.settled_on && <span className="text-xs text-slate-400">{dateLabel(r.settled_on)}</span>}</span> },
          ]} />
        {q.data && <Pagination page={Number(page)} limit={LIMIT} total={q.data.total} onPage={(p) => setPage(String(p))} />}
      </Card>
    </div>
  );
}
