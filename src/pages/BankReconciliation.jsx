import { useState } from 'react';
import { AlertTriangle, ChevronDown, CircleAlert, CircleCheck, RotateCw } from 'lucide-react';
import { api, exportUrl } from '../lib/api.js';
import { useApi } from '../lib/useApi.js';
import { useAppState } from '../lib/state.jsx';
import { amount, dateLabel, inr, int, monthLabel } from '../lib/format.js';
import { Badge, Card, DownloadButton, Empty, ErrorState, Hint, LoadingBlock, PageHeader, RecordLink } from '../components/ui.jsx';

// What each group means, in plain words, shown under its heading.
const GROUP_HELP = {
  books_not_bank: 'Recorded in Tally by month end, but the bank had not cleared it yet (or never will: a duplicate entry).',
  bank_not_books: 'On the bank statement by month end, but not yet recorded in Tally (for example, a bank charge nobody booked).',
  amount_difference: 'In both, but the amounts do not agree: a fee deducted by the bank, or a voucher entered on the wrong side.',
};

/** +₹1,234.00 (add to the book balance) or −₹1,234.00 (deduct). */
function Adj({ value, strong = false }) {
  if (value == null) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  const tone = value > 0 ? 'text-brand-dark' : value < 0 ? 'text-rose-700' : 'text-slate-500';
  return <span className={`whitespace-nowrap tabular-nums ${tone} ${strong ? 'font-semibold' : ''}`}>{sign}₹{amount(Math.abs(value))}</span>;
}

function BalanceRow({ label, sub, value }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 bg-slate-50 px-4 py-3">
      <div>
        <div className="font-semibold">{label}</div>
        {sub && <div className="text-xs text-slate-500">{sub}</div>}
      </div>
      <div className="font-display text-lg font-bold tabular-nums">{inr(value)}</div>
    </div>
  );
}

function Group({ group, items, open, onToggle }) {
  const empty = group.count === 0;
  return (
    <div className="border-t border-slate-100">
      <button type="button" onClick={onToggle} disabled={empty} aria-expanded={open}
        className="group flex w-full items-start justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 disabled:cursor-default disabled:hover:bg-transparent">
        <span className="flex min-w-0 items-start gap-2">
          <ChevronDown className={`mt-0.5 h-4 w-4 flex-none text-slate-400 transition ${open ? '' : '-rotate-90'} ${empty ? 'opacity-0' : ''}`} aria-hidden="true" />
          <span className="min-w-0">
            <span className="block font-medium">
              {group.label}
              <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{empty ? 'none' : `${int(group.count)} ${group.count === 1 ? 'item' : 'items'}`}</span>
            </span>
            <span className="mt-0.5 block text-xs text-slate-500">{GROUP_HELP[group.category]}</span>
            {!empty && (group.add > 0 && group.less > 0) && (
              <span className="mt-1 block text-xs text-slate-500">Add ₹{amount(group.add)} · Less ₹{amount(group.less)}</span>
            )}
          </span>
        </span>
        <span className="pt-0.5 text-right">{empty ? <span className="text-sm text-slate-400">₹0.00</span> : <Adj value={group.total} strong />}</span>
      </button>
      {open && !empty && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100 md:hidden">
          {items.map((i, n) => (
            <li key={`m-${i.voucher_ids.join()}-${i.bank_ids.join()}-${i.kind}-${n}`} className="px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs text-slate-500">{dateLabel(i.date)}{i.cleared_on ? ` · cleared ${dateLabel(i.cleared_on)}` : ''}</span>
                <Adj value={i.adjustment} />
              </div>
              <div className="mt-1 text-sm text-ink">{i.note}</div>
              {i.description && <div className="mt-0.5 text-xs text-slate-500">{i.description}</div>}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                {i.voucher_ids.map((id) => <RecordLink key={id} source="tally" id={id} />)}
                {i.bank_ids.map((id) => <RecordLink key={id} source="bank" id={id} />)}
                {i.exception_type && <Badge type={i.exception_type} />}
                {i.review && <Badge type="review">link needs review</Badge>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {open && !empty && (
        <div className="hidden overflow-x-auto pb-2 md:block">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2 pl-10 pr-3 font-medium">Date</th>
                <th className="px-3 py-2 font-medium">Records</th>
                <th className="px-3 py-2 font-medium">Detail</th>
                <th className="px-3 py-2 font-medium">Cleared</th>
                <th className="px-4 py-2 text-right font-medium">Add / (less)</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i, n) => (
                <tr key={`${i.voucher_ids.join()}-${i.bank_ids.join()}-${i.kind}-${n}`} className="border-t border-slate-100 align-top">
                  <td className="whitespace-nowrap py-2.5 pl-10 pr-3 text-slate-600">{dateLabel(i.date)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-col gap-1">
                      {i.voucher_ids.map((id) => <RecordLink key={id} source="tally" id={id} />)}
                      {i.bank_ids.map((id) => <RecordLink key={id} source="bank" id={id} />)}
                    </div>
                  </td>
                  <td className="max-w-[420px] px-3 py-2.5">
                    <div className="text-ink">{i.note}</div>
                    {i.description && <div className="mt-0.5 truncate text-xs text-slate-500" title={i.description}>{i.description}</div>}
                    <div className="mt-1 flex flex-wrap gap-1">
                      {i.exception_type && <Badge type={i.exception_type} />}
                      {i.review && <Badge type="review">link needs review</Badge>}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">{i.cleared_on ? dateLabel(i.cleared_on) : <span className="text-slate-400">—</span>}</td>
                  <td className="px-4 py-2.5 text-right"><Adj value={i.adjustment} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function BankReconciliation() {
  const { month } = useAppState();
  const q = useApi(() => (month ? api.brs(month) : Promise.resolve(null)), [month]);
  const [closed, setClosed] = useState({});

  if (!month) return q.loading ? <LoadingBlock className="h-80" /> : <Empty title="No reconciliation run yet" hint='Run "npm run seed" in the backend, or start a run from Runs & data quality.' />;
  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;
  const s = q.data;
  if (!s) return <LoadingBlock className="h-80" label="Building the statement…" />;

  const header = (
    <PageHeader
      title={`Bank reconciliation · ${monthLabel(s.month)}`}
      subtitle={`Explains why the bank balance in Tally (the books) differs from the bank statement on ${dateLabel(s.as_of)}. Start from the book balance, add or deduct each item, and you arrive at the bank balance.`}
      actions={<button type="button" className="btn" onClick={q.reload}><RotateCw className="h-4 w-4" />Refresh</button>}
    />
  );

  if (s.status !== 'ok') {
    return (
      <div>
        {header}
        <div className="card flex items-start gap-3 border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
          <div>
            <div className="font-semibold">The statement cannot be built yet</div>
            <p className="mt-1">{s.message}</p>
          </div>
        </div>
      </div>
    );
  }

  const itemsBy = (cat) => s.items.filter((i) => i.category === cat);
  const itemCount = s.items.length;

  return (
    <div className={q.loading ? 'opacity-70 transition-opacity' : ''}>
      {header}

      <div className={`card mb-4 flex flex-wrap items-center gap-3 p-4 ${s.check_ok ? 'border-brand/30 bg-brand-soft/50' : 'border-rose-200 bg-rose-50'}`} role="status">
        {s.check_ok
          ? <CircleCheck className="h-6 w-6 flex-none text-brand-dark" aria-hidden="true" />
          : <CircleAlert className="h-6 w-6 flex-none text-rose-600" aria-hidden="true" />}
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{s.check_ok ? 'Reconciled: the difference is fully explained' : `${inr(Math.abs(s.unexplained))} is not explained`}</div>
          <p className="text-sm text-slate-600">
            {s.difference === 0
              ? 'Books and bank agree on this date.'
              : `Books and bank differ by ${inr(Math.abs(s.difference))}; ${int(itemCount)} ${itemCount === 1 ? 'item accounts' : 'items account'} for ${s.check_ok ? 'all of it' : 'part of it'}.`}
          </p>
        </div>
      </div>

      {s.warnings?.length > 0 && (
        <div className="card mb-4 border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
          {s.warnings.map((w) => <p key={w} className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />{w}</p>)}
        </div>
      )}

      <section aria-label="Balances" className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Balance as per books', s.book_balance, 'Tally bank ledger'],
          ['Balance as per bank', s.bank_balance, 'Bank statement'],
          ['Difference', s.difference, 'Bank − books'],
          ['Reconciling items', null, `${int(itemCount)} items`],
        ].map(([label, v, sub]) => (
          <div key={label} className="card p-4">
            <div className="text-sm text-slate-500">{label}</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums">{v == null ? int(itemCount) : inr(v)}</div>
            <div className="mt-1 text-xs text-slate-500">{sub}</div>
          </div>
        ))}
      </section>

      <Hint>Click a group to show or hide its items. Click any voucher or bank ID to trace it.</Hint>
      <Card title={`Statement as on ${dateLabel(s.as_of)}`} bodyClass="p-0"
        subtitle={`Opening balances on ${dateLabel(s.opening.as_of)}: Tally ${inr(s.opening.tally)} · bank ${inr(s.opening.bank)}${s.opening.source === 'file' ? ' (from opening_balances.json)' : ' (worked out from the statement)'}`}>
        <BalanceRow label="Balance as per books (Tally)" sub="Opening balance + receipts − payments up to month end" value={s.book_balance} />
        {s.groups.map((g) => (
          <Group key={g.category} group={g} items={itemsBy(g.category)} open={!closed[g.category]}
            onToggle={() => setClosed((c) => ({ ...c, [g.category]: !c[g.category] }))} />
        ))}
        <div className="border-t border-slate-200" />
        <BalanceRow label="Balance as per bank statement" sub="Opening balance + credits − debits up to month end" value={s.bank_balance} />
        <div className={`flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm ${s.check_ok ? 'border-brand/20 text-brand-dark' : 'border-rose-200 text-rose-700'}`}>
          <span className="flex items-center gap-2 font-medium">
            {s.check_ok ? <CircleCheck className="h-4 w-4" aria-hidden="true" /> : <CircleAlert className="h-4 w-4" aria-hidden="true" />}
            {s.check_ok ? 'Check: books + items = bank' : 'Check: not explained by the items above'}
          </span>
          <span className="tabular-nums font-semibold">Unexplained {inr(s.unexplained)}</span>
        </div>
      </Card>

      <section aria-labelledby="brs-dl" className="card mt-4 p-4">
        <h2 id="brs-dl" className="mb-1 text-base font-semibold">Download this statement</h2>
        <p className="mb-3 text-xs text-slate-500">Click a file to save it. Built from the database, so it matches this page exactly.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <DownloadButton file={`bank_reconciliation_${s.month}.csv`} href={exportUrl('bank_reconciliation.csv', { month: s.month })} caption="Book balance, every item and the bank balance, one row each" />
          <DownloadButton file={`bank_reconciliation_${s.month}.json`} href={exportUrl('bank_reconciliation.json', { month: s.month })} caption="The full statement with groups and warnings" />
        </div>
      </section>
    </div>
  );
}
