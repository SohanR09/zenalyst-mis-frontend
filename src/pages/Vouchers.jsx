import { useState } from 'react';
import { api } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/useApi.js';
import { useAppState, useQueryParam } from '../lib/state.jsx';
import { amount, dateLabel, monthLabel } from '../lib/format.js';
import { Badge, Card, DataTable, Empty, PageHeader, Pagination, RecordLink, Segmented } from '../components/ui.jsx';

const LIMIT = 50;

export default function Vouchers() {
  const { month } = useAppState();
  const [type, setType] = useQueryParam('type');
  const [page, setPage] = useQueryParam('page', '1');
  const [search, setSearch] = useState('');
  const term = useDebounced(search);
  const q = useApi(() => (month ? api.vouchers({ month, type, search: term, page, limit: LIMIT }) : Promise.resolve(null)), [month, type, term, page]);

  return (
    <div>
      <PageHeader title="Vouchers (Tally)" subtitle={`The company's bank book for ${monthLabel(month)}. Each voucher should link to a bank line, and receipts and payments to trade parties should also link to SAP invoices.`} />
      <Card bodyClass="p-0" title={`${q.data?.total ?? '…'} vouchers`}
        actions={(
          <div className="flex flex-wrap items-end gap-2">
            <Segmented label="Voucher type" value={type} onChange={setType} options={[{ value: '', label: 'All' }, { value: 'receipt', label: 'Receipts' }, { value: 'payment', label: 'Payments' }, { value: 'journal', label: 'Journals' }]} />
            <input className="input w-56" placeholder="Voucher, ledger or narration" value={search} onChange={(e) => { setSearch(e.target.value); setPage('1'); }} aria-label="Search vouchers" />
          </div>
        )}>
        <DataTable rows={q.data?.items} loading={q.loading} error={q.error} onRetry={q.reload} rowKey={(r) => r.voucher_no}
          empty={<Empty title="No vouchers match" />}
          columns={[
            { key: 'date', header: 'Date', render: (r) => <span className="whitespace-nowrap">{dateLabel(r.voucher_date)}</span> },
            { key: 'no', header: 'Voucher', render: (r) => <RecordLink source="tally" id={r.voucher_no} showTag={false} /> },
            { key: 'type', header: 'Type', render: (r) => <span className="capitalize">{r.voucher_type}</span> },
            { key: 'ledger', header: 'Ledger', render: (r) => r.party_ledger },
            { key: 'narr', header: 'Narration', render: (r) => <span className="text-slate-600">{r.narration}</span> },
            { key: 'in', header: 'Money in', num: true, render: (r) => (r.direction === 'in' ? amount(r.amount) : '') },
            { key: 'out', header: 'Money out', num: true, render: (r) => (r.direction === 'out' ? amount(r.amount) : '') },
            { key: 'links', header: 'Links', render: (r) => <span className="whitespace-nowrap text-xs text-slate-600">{r.sap_links} SAP · {r.bank_links} bank</span> },
            { key: 'exc', header: 'Exception', render: (r) => (r.exception ? <Badge type={r.exception} /> : <span className="text-slate-300">—</span>) },
          ]} />
        {q.data && <Pagination page={Number(page)} limit={LIMIT} total={q.data.total} onPage={(p) => setPage(String(p))} />}
      </Card>
    </div>
  );
}
