import { useState } from 'react';
import { api, exportUrl } from '../lib/api.js';
import { useApi, useDebounced } from '../lib/useApi.js';
import { useAppState, useQueryParam } from '../lib/state.jsx';
import { amount, monthLabel } from '../lib/format.js';
import { ActiveFilter, Badge, Card, DataTable, DownloadButton, Empty, FilterCard, Hint, PageHeader, Pagination, RecordLink, Segmented, Select } from '../components/ui.jsx';

const RULES = [
  ['', 'All rules'],
  ['ST1_REFERENCE', 'ST1 reference in narration'], ['ST1_REFERENCE_PART', 'ST1 reference, part payment'],
  ['ST2_AMOUNT', 'ST2 party + amount'], ['ST3_COMBINATION', 'ST3 several invoices'],
  ['ST4_BALANCE', 'ST4 balance of part payment'], ['ST5_PART_PAIR', 'ST5 two part payments'], ['ST5_ROUND_SHARE', 'ST5 round-share part payment'],
  ['TB0_JOURNAL_MONTH', 'TB0 monthly charges journal'], ['TB0_JOURNAL_SINGLE', 'TB0 journal, one line'],
  ['TB1_EXACT', 'TB1 same amount, party, date'], ['TB1_WEAK_PARTY', 'TB1 weak party match'],
  ['TB2_MANY_VOUCHERS', 'TB2 one bank line, many vouchers'], ['TB2_MANY_VOUCHERS_LESS_CHARGES', 'TB2 … less bank charges'], ['TB2_MANY_BANK_LINES', 'TB2 one voucher, many bank lines'],
  ['TB3_AMOUNT_DIFF', 'TB3 amounts differ'], ['TB4_WRONG_SIDE', 'TB4 wrong side'], ['TB5_UNIQUE_AMOUNT', 'TB5 no party name'],
].map(([value, label]) => ({ value, label }));
const LIMIT = 50;

export default function Matches() {
  const { month } = useAppState();
  const [scope, setScope] = useQueryParam('scope', 'month');
  const [type, setType] = useQueryParam('type');
  const [pair, setPair] = useQueryParam('pair');
  const [rule, setRule] = useQueryParam('rule');
  const [page, setPage] = useQueryParam('page', '1');
  const [search, setSearch] = useState('');
  const term = useDebounced(search);
  const m = scope === 'month' ? month : null;
  const q = useApi(() => api.matches({ month: m, type, pair, rule, search: term, page, limit: LIMIT }), [m, type, pair, rule, term, page]);
  const summary = useApi(() => api.matchSummary(m), [m]);
  const total = (p, t) => (summary.data ?? []).filter((r) => (!p || r.pair === p) && (!t || r.match_type === t)).reduce((s, r) => s + r.count, 0);

  return (
    <div>
      <PageHeader title="Reconciliation links"
        subtitle="Every link between two records, the rule that made it and why. Links of one payment share a match ID. SAP→Tally links belong to the voucher's month; Tally→bank links to the month of either side."
        actions={<DownloadButton compact file="matches.csv" href={exportUrl('matches.csv', { month: m })} />} />

      <Hint>Click a card to list only the links between those two systems. Click it again to see all links.</Hint>
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        {[['sap-tally', 'SAP → Tally', 'Which voucher paid which invoice (after TDS, part payments, several invoices at once).'],
          ['tally-bank', 'Tally → Bank', 'Which bank line each voucher became (same amount and party, split credits, bank charges).']].map(([p, label, desc]) => (
          <FilterCard key={p} active={pair === p} onClick={() => setPair(pair === p ? '' : p)}
            badge={<span className="text-sm font-semibold">{label}</span>}
            count={summary.data ? total(p) : null}
            sub={summary.data ? `${total(p, 'exact')} exact · ${total(p, 'fuzzy')} fuzzy · ${total(p, 'review')} review` : ''}
            description={desc} />
        ))}
      </div>

      <Card bodyClass="p-0"
        title={(
          <span className="flex flex-wrap items-center gap-2">
            <span>{m ? monthLabel(m) : 'All months'}: {q.data?.total ?? '…'} links</span>
            {pair && <ActiveFilter label={pair === 'sap-tally' ? 'SAP → Tally only' : 'Tally → Bank only'} onClear={() => setPair('')} />}
          </span>
        )}
        actions={(
          <div className="flex flex-wrap items-end gap-2">
            <Segmented label="Period" value={scope} onChange={setScope} options={[{ value: 'month', label: 'Selected month' }, { value: 'all', label: 'All months' }]} />
            <Segmented label="Match type" value={type} onChange={setType} options={[{ value: '', label: 'Any' }, { value: 'exact', label: 'Exact' }, { value: 'fuzzy', label: 'Fuzzy' }, { value: 'review', label: 'Review' }]} />
            <Select id="rule" value={rule} onChange={setRule} options={RULES} className="w-60" />
            <input className="input w-48" placeholder="Search ID or reason" value={search} onChange={(e) => { setSearch(e.target.value); setPage('1'); }} aria-label="Search links" />
          </div>
        )}>
        <DataTable rows={q.data?.items} loading={q.loading} error={q.error} onRetry={q.reload}
          rowKey={(r) => `${r.left_source}:${r.left_id}>${r.right_id}`}
          empty={<Empty title="No links match these filters" />}
          columns={[
            { key: 'mid', header: 'Match', render: (r) => <span className="font-mono text-xs text-slate-500">{r.match_id}</span> },
            { key: 'l', header: 'From', render: (r) => <RecordLink source={r.left_source} id={r.left_id} /> },
            { key: 'r', header: 'To', render: (r) => <RecordLink source={r.right_source} id={r.right_id} /> },
            { key: 't', header: 'Type', render: (r) => <Badge type={r.match_type}>{r.match_type} · {r.confidence.toFixed(2)}</Badge> },
            { key: 'rule', header: 'Rule', render: (r) => <span className="font-mono text-xs">{r.rule}</span> },
            { key: 'reason', header: 'Reason', render: (r) => r.reason },
            { key: 'amt', header: 'Cash applied', num: true, render: (r) => (r.allocated_amount == null ? '—' : amount(r.allocated_amount)) },
          ]} />
        {q.data && <Pagination page={Number(page)} limit={LIMIT} total={q.data.total} onPage={(p) => setPage(String(p))} />}
      </Card>
    </div>
  );
}
