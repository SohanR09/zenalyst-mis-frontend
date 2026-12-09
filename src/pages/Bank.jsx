import { useState } from 'react';
import { api } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/useApi.js';
import { useAppState, useQueryParam } from '../lib/state.jsx';
import { amount, dateLabel, monthLabel } from '../lib/format.js';
import { Badge, Card, DataTable, Empty, PageHeader, Pagination, RecordLink, Segmented, Select, typeLabel } from '../components/ui.jsx';

const LIMIT = 50;
const CATEGORIES = ['', 'party', 'bank_charges', 'interest', 'salary', 'gst', 'tax', 'pf_esi', 'loan', 'rent', 'other'];

export default function Bank() {
  const { month } = useAppState();
  const [status, setStatus] = useQueryParam('status');
  const [category, setCategory] = useQueryParam('category');
  const [page, setPage] = useQueryParam('page', '1');
  const [search, setSearch] = useState('');
  const term = useDebounced(search);
  const q = useApi(() => (month ? api.bankLines({ month, status, category, search: term, page, limit: LIMIT }) : Promise.resolve(null)), [month, status, category, term, page]);

  return (
    <div>
      <PageHeader title="Bank lines" subtitle={`The bank statement for ${monthLabel(month)}: the money that actually moved. A line is reconciled when it links to a Tally voucher; unreconciled lines feed the MIS "unreconciled" figures.`} />
      <Card bodyClass="p-0" title={`${q.data?.total ?? '…'} bank lines`}
        actions={(
          <div className="flex flex-wrap items-end gap-2">
            <Segmented label="Status" value={status} onChange={setStatus} options={[{ value: '', label: 'All' }, { value: 'reconciled', label: 'Reconciled' }, { value: 'unreconciled', label: 'Unreconciled' }]} />
            <Select id="bank-cat" value={category} onChange={setCategory} options={CATEGORIES.map((c) => ({ value: c, label: c ? typeLabel(c) : 'All categories' }))} />
            <input className="input w-56" placeholder="Txn ID or description" value={search} onChange={(e) => { setSearch(e.target.value); setPage('1'); }} aria-label="Search bank lines" />
          </div>
        )}>
        <DataTable rows={q.data?.items} loading={q.loading} error={q.error} onRetry={q.reload} rowKey={(r) => r.txn_id}
          empty={<Empty title="No bank lines match" hint={status === 'unreconciled' ? 'Every bank line this month is linked to the books.' : undefined} />}
          columns={[
            { key: 'date', header: 'Date', render: (r) => <span className="whitespace-nowrap">{dateLabel(r.txn_date)}</span> },
            { key: 'id', header: 'Txn ID', render: (r) => <RecordLink source="bank" id={r.txn_id} showTag={false} /> },
            { key: 'desc', header: 'Description', render: (r) => <span className="font-mono text-xs">{r.description}</span> },
            { key: 'dr', header: 'Debit', num: true, render: (r) => (r.direction === 'out' ? amount(r.amount) : '') },
            { key: 'cr', header: 'Credit', num: true, render: (r) => (r.direction === 'in' ? amount(r.amount) : '') },
            { key: 'bal', header: 'Balance', num: true, render: (r) => amount(r.balance) },
            { key: 'cat', header: 'Category', render: (r) => <span className="text-xs capitalize text-slate-600">{typeLabel(r.category)}</span> },
            { key: 'st', header: 'Status', render: (r) => (r.exception ? <Badge type={r.exception} /> : <Badge type={r.reconciled ? 'reconciled' : 'unreconciled'} />) },
          ]} />
        {q.data && <Pagination page={Number(page)} limit={LIMIT} total={q.data.total} onPage={(p) => setPage(String(p))} />}
      </Card>
    </div>
  );
}
