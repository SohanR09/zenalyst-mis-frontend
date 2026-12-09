import { useState } from 'react';
import { Bar, CartesianGrid, Cell, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from 'recharts';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { compactInr, inr, pctChange, shortMonth } from '../lib/format.js';
import { Segmented } from './ui.jsx';

const C = { brand: '#00a862', ink: '#0b0b10', slate: '#94a3b8', sap: '#3557d6', tally: '#c2410c', bank: '#0b7c86', rose: '#e11d48' };

/** One MIS figure: exact value (as in mis_summary.json), short form, and change vs last month. */
export function KpiCard({ label, value, prev, hint, goodWhenUp = true, format = inr, sub, accent }) {
  const change = pctChange(value, prev);
  let Icon = Minus;
  let tone = 'text-slate-500';
  if (change !== null && Math.abs(change) >= 0.05) {
    Icon = change > 0 ? ArrowUpRight : ArrowDownRight;
    const good = (change > 0) === goodWhenUp;
    tone = good ? 'text-brand-dark' : 'text-rose-600';
  }
  return (
    <div className="card flex flex-col gap-1 p-4" title={hint}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-slate-600">{label}</span>
        {accent}
      </div>
      <div className={`font-display text-[22px] font-bold leading-tight tabular-nums sm:text-[24px] ${Number(value) < 0 ? 'text-rose-600' : ''}`}>{format(value)}</div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
        {sub && <span className="text-slate-500">{sub}</span>}
        {prev !== undefined && (
          <span className={`inline-flex items-center gap-0.5 ${tone}`}>
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {change === null ? 'no prior month' : `${change > 0 ? '+' : ''}${change.toFixed(1)}% vs last month`}
          </span>
        )}
      </div>
    </div>
  );
}

function MoneyTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs shadow-md">
      <div className="mb-1 font-semibold">{shortMonth(label)}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: p.color || p.payload?.fill }} />{p.name}</span>
          <span className="font-medium tabular-nums">{inr(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

const VIEWS = [
  { value: 'pl', label: 'Revenue vs expenses' },
  { value: 'cash', label: 'Cash' },
  { value: 'outstanding', label: 'Receivables & payables' },
];

/** The three-month trend, with the selected month highlighted. */
export function TrendChart({ trend, month }) {
  const [view, setView] = useState('pl');
  const dim = (m) => (m === month ? 1 : 0.4);
  const axis = { tickFormatter: compactInr, tick: { fontSize: 12, fill: '#64748b' }, width: 78, axisLine: false, tickLine: false };
  const x = { dataKey: 'month', tickFormatter: shortMonth, tick: { fontSize: 12, fill: '#334155' }, axisLine: { stroke: '#e2e8f0' }, tickLine: false };
  return (
    <div>
      <div className="mb-3"><Segmented options={VIEWS} value={view} onChange={setView} label="Trend view" /></div>
      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={trend} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="#eef2f6" />
            <XAxis {...x} />
            {view === 'pl' && (<>
              <YAxis {...axis} />
              <Tooltip content={<MoneyTooltip />} cursor={{ fill: '#f1f5f9' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="revenue" name="Revenue (net)" fill={C.brand} radius={[4, 4, 0, 0]} maxBarSize={56}>
                {trend.map((t) => <Cell key={t.month} fillOpacity={dim(t.month)} />)}
              </Bar>
              <Bar dataKey="expenses" name="Expenses (net)" fill={C.ink} radius={[4, 4, 0, 0]} maxBarSize={56}>
                {trend.map((t) => <Cell key={t.month} fillOpacity={dim(t.month)} />)}
              </Bar>
            </>)}
            {view === 'cash' && (<>
              <YAxis yAxisId="flow" {...axis} />
              <YAxis yAxisId="bal" orientation="right" {...axis} />
              <Tooltip content={<MoneyTooltip />} cursor={{ fill: '#f1f5f9' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <ReferenceLine yAxisId="flow" y={0} stroke="#cbd5e1" />
              <Bar yAxisId="flow" dataKey="net_cash_flow" name="Net cash flow" radius={[4, 4, 0, 0]} maxBarSize={56} fill={C.brand}>
                {trend.map((t) => <Cell key={t.month} fill={t.net_cash_flow < 0 ? C.rose : C.brand} fillOpacity={dim(t.month)} />)}
              </Bar>
              <Line yAxisId="bal" type="monotone" dataKey="closing_bank_balance" name="Closing bank balance" stroke={C.bank} strokeWidth={2.5} dot={{ r: 4 }} />
            </>)}
            {view === 'outstanding' && (<>
              <YAxis {...axis} />
              <Tooltip content={<MoneyTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="receivables_outstanding" name="Receivables outstanding" stroke={C.sap} strokeWidth={2.5} dot={{ r: 4 }} />
              <Line type="monotone" dataKey="payables_outstanding" name="Payables outstanding" stroke={C.tally} strokeWidth={2.5} dot={{ r: 4 }} />
            </>)}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Top 5 vendors as ranked bars; exact amounts on the right. */
export function TopVendors({ vendors }) {
  if (!vendors?.length) return <p className="text-sm text-slate-500">No purchases posted this month.</p>;
  const max = Math.max(...vendors.map((v) => v.net_amount));
  return (
    <ol className="space-y-3">
      {vendors.map((v, i) => (
        <li key={v.vendor} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1">
          <span className="text-sm font-semibold text-slate-400">{i + 1}</span>
          <span className="truncate text-sm font-medium" title={v.vendor}>{v.vendor}</span>
          <span className="text-sm tabular-nums">{inr(v.net_amount)}</span>
          <span />
          <div className="col-span-2 h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full bg-tally" style={{ width: `${(v.net_amount / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Link counts per pair, split by match type. */
export function LinkMix({ rows }) {
  const pairs = [['sap-tally', 'SAP → Tally'], ['tally-bank', 'Tally → Bank']];
  const types = [['exact', 'bg-brand'], ['fuzzy', 'bg-amber-400'], ['review', 'bg-rose-400']];
  return (
    <div className="space-y-4">
      {pairs.map(([key, label]) => {
        const r = rows.filter((x) => x.pair === key);
        const total = r.reduce((s, x) => s + x.count, 0);
        return (
          <div key={key}>
            <div className="mb-1 flex items-center justify-between text-sm"><span className="font-medium">{label}</span><span className="tabular-nums text-slate-500">{total} links</span></div>
            <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
              {types.map(([t, cls]) => {
                const c = r.find((x) => x.match_type === t)?.count ?? 0;
                return c ? <div key={t} className={cls} style={{ width: `${(c / total) * 100}%` }} title={`${t}: ${c}`} /> : null;
              })}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
              {types.map(([t, cls]) => {
                const c = r.find((x) => x.match_type === t)?.count ?? 0;
                return <span key={t} className="inline-flex items-center gap-1"><span className={`h-2 w-2 rounded-full ${cls}`} />{t} {c}</span>;
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
