import { AlertTriangle, ArrowRight, Check, ChevronLeft, ChevronRight, Download, FileJson, FileSpreadsheet, Inbox, Loader2, MousePointerClick, RotateCw, X } from 'lucide-react';
import { useAppState } from '../lib/state.jsx';
import { int } from '../lib/format.js';

export const SOURCE_STYLE = {
  sap: { label: 'SAP', cls: 'bg-sap-soft text-sap border-sap/20' },
  tally: { label: 'Tally', cls: 'bg-tally-soft text-tally border-tally/20' },
  bank: { label: 'Bank', cls: 'bg-bank-soft text-bank border-bank/20' },
};

export function SourceTag({ source }) {
  const s = SOURCE_STYLE[source] ?? { label: source, cls: 'bg-slate-100 text-slate-600 border-slate-200' };
  return <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-semibold ${s.cls}`}>{s.label}</span>;
}

const TYPE_STYLE = {
  exact: 'bg-brand-soft text-brand-dark border-brand/30',
  fuzzy: 'bg-amber-50 text-amber-800 border-amber-200',
  review: 'bg-rose-50 text-rose-700 border-rose-200',
  unmatched: 'bg-slate-100 text-slate-700 border-slate-300',
  duplicate: 'bg-violet-50 text-violet-700 border-violet-200',
  amount_mismatch: 'bg-amber-50 text-amber-800 border-amber-200',
  needs_review: 'bg-rose-50 text-rose-700 border-rose-200',
  settled: 'bg-brand-soft text-brand-dark border-brand/30',
  part_paid: 'bg-amber-50 text-amber-800 border-amber-200',
  open: 'bg-slate-100 text-slate-700 border-slate-300',
  reconciled: 'bg-brand-soft text-brand-dark border-brand/30',
  unreconciled: 'bg-rose-50 text-rose-700 border-rose-200',
  succeeded: 'bg-brand-soft text-brand-dark border-brand/30',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  running: 'bg-amber-50 text-amber-800 border-amber-200',
};

export const typeLabel = (t) => String(t ?? '').replace(/_/g, ' ');

export function Badge({ type, children }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${TYPE_STYLE[type] ?? 'bg-slate-100 text-slate-700 border-slate-200'}`}>
      {children ?? typeLabel(type)}
    </span>
  );
}

/** A record ID that opens the trace panel. */
export function RecordLink({ source, id, showTag = true }) {
  const { openTrace } = useAppState();
  return (
    <span className="inline-flex items-center gap-1.5">
      {showTag && <SourceTag source={source} />}
      <button type="button" className="link" onClick={() => openTrace(source, id)} title={`Trace ${source} ${id}`}>{id}</button>
    </span>
  );
}

export function Spinner({ className = '' }) {
  return <Loader2 className={`h-4 w-4 animate-spin text-slate-400 ${className}`} aria-hidden="true" />;
}

export function LoadingBlock({ label = 'Loading…', className = 'h-40' }) {
  return (
    <div className={`flex items-center justify-center gap-2 text-sm text-slate-500 ${className}`} role="status">
      <Spinner /> {label}
    </div>
  );
}

export function ErrorState({ error, onRetry, compact = false }) {
  return (
    <div className={`flex ${compact ? 'items-center' : 'flex-col items-start'} gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800`} role="alert">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
        <span>{error?.message ?? String(error)}</span>
      </div>
      {onRetry && <button type="button" className="btn" onClick={onRetry}><RotateCw className="h-4 w-4" /> Try again</button>}
    </div>
  );
}

export function Empty({ title = 'Nothing here', hint }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 py-10 text-center text-sm text-slate-500">
      <Inbox className="h-6 w-6 text-slate-300" aria-hidden="true" />
      <div className="font-medium text-slate-600">{title}</div>
      {hint && <div className="max-w-sm">{hint}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[28px] font-bold leading-tight sm:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-sm text-slate-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Pill buttons for a small set of filter values. */
export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1" role="group" aria-label={label}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value;
        const text = typeof o === 'string' ? o : o.label;
        const on = value === v;
        return (
          <button key={v || 'all'} type="button" aria-pressed={on} onClick={() => onChange(v)}
            className={`rounded-md px-2.5 py-1.5 text-[13px] font-medium ${on ? 'bg-ink text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            {text}
          </button>
        );
      })}
    </div>
  );
}

export function Select({ id, label, value, onChange, options, className = '' }) {
  return (
    <div className={className}>
      {label && <label className="label" htmlFor={id}>{label}</label>}
      <select id={id} className="input pr-8" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function Pagination({ page, limit, total, onPage }) {
  const pages = Math.max(1, Math.ceil((total || 0) / limit));
  const from = total ? (page - 1) * limit + 1 : 0;
  const to = Math.min(total || 0, page * limit);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-3 py-2.5 text-sm text-slate-600">
      <span>{total ? `${int(from)}–${int(to)} of ${int(total)}` : 'No rows'}</span>
      <div className="flex items-center gap-1">
        <button type="button" className="btn px-2" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
        <span className="px-2 tabular-nums">Page {page} of {pages}</span>
        <button type="button" className="btn px-2" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

/**
 * Table with loading, error and empty states. columns: [{ key, header, render?, className?, num? }]
 * Below 640px every row turns into a labelled card so no column is cut off on a phone.
 */
export function DataTable({ columns, rows, rowKey, loading, error, onRetry, empty, onRowClick }) {
  if (error && !rows?.length) return <div className="p-4"><ErrorState error={error} onRetry={onRetry} /></div>;
  if (loading && !rows) return <LoadingBlock />;
  if (!rows?.length) return empty ?? <Empty />;
  return (
    <div className={`relative ${loading ? 'opacity-60' : ''}`}>
      {loading && <div className="absolute right-3 top-2"><Spinner /></div>}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full border-collapse">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>{columns.map((c) => <th key={c.key} scope="col" className={`th ${c.num ? 'text-right' : ''}`}>{c.header}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r, i) => (
              <tr key={rowKey(r, i)} className={onRowClick ? 'cursor-pointer hover:bg-slate-50' : 'hover:bg-slate-50/60'} onClick={onRowClick ? () => onRowClick(r) : undefined}>
                {columns.map((c) => <td key={c.key} className={`td ${c.num ? 'num' : ''} ${c.className ?? ''}`}>{c.render ? c.render(r) : r[c.key] ?? '—'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-slate-100 sm:hidden">
        {rows.map((r, i) => (
          <li key={rowKey(r, i)} className="grid gap-1.5 px-3 py-3" onClick={onRowClick ? () => onRowClick(r) : undefined}>
            {columns.map((c) => (
              <div key={c.key} className="flex items-start justify-between gap-3 text-sm">
                <span className="flex-none text-xs text-slate-500">{c.header}</span>
                <span className={`min-w-0 text-right ${c.num ? 'tabular-nums' : ''}`}>{c.render ? c.render(r) : r[c.key] ?? '—'}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Card({ title, subtitle, actions, children, className = '', bodyClass = 'p-4' }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

/**
 * A download link that looks like one: file icon, file name, what it contains, and a download arrow.
 * The browser saves the file (the API sends it as an attachment).
 */
export function DownloadButton({ href, file, caption, compact = false }) {
  const Icon = file.endsWith('.json') ? FileJson : FileSpreadsheet;
  if (compact) {
    return (
      <a className="btn" href={href} download title={`Download ${file}`}>
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>Download {file}</span>
      </a>
    );
  }
  return (
    <a href={href} download title={`Download ${file}`}
      className="group flex min-w-0 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 hover:border-brand hover:bg-brand-soft/40">
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-md bg-slate-100 text-slate-600 group-hover:bg-white group-hover:text-brand-dark">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-[13px] font-medium text-ink">{file}</span>
        {caption && <span className="block truncate text-xs text-slate-500">{caption}</span>}
      </span>
      <span className="inline-flex flex-none items-center gap-1 rounded-md bg-ink px-2 py-1 text-xs font-medium text-white group-hover:bg-brand-dark">
        <Download className="h-3.5 w-3.5" aria-hidden="true" />Download
      </span>
    </a>
  );
}

/** A small "how to use this" line above interactive elements. */
export function Hint({ children, icon: Icon = MousePointerClick }) {
  return (
    <p className="mb-2 flex items-center gap-1.5 text-[13px] text-slate-600">
      <Icon className="h-4 w-4 flex-none text-sap" aria-hidden="true" />{children}
    </p>
  );
}

/**
 * A summary card that is also a filter. It says so in its footer ("Show only these"),
 * lifts on hover, and when active shows a dark outline and "Showing only these · click to clear".
 */
export function FilterCard({ active, onClick, badge, count, description, sub, disabledHint = 'None in this period' }) {
  const none = !count;
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`group card flex h-full flex-col p-4 text-left transition hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ink ${active ? 'border-ink bg-slate-50 shadow-md ring-2 ring-ink' : ''}`}>
      <div className="flex items-center justify-between gap-2">{badge}<span className="font-display text-2xl font-bold tabular-nums">{count ?? '…'}</span></div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
      {description && <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-500">{description}</p>}
      <div className={`mt-3 flex items-center gap-1.5 border-t pt-2.5 text-[13px] font-medium ${active ? 'border-slate-300 text-ink' : 'border-slate-100 text-sap'}`}>
        {active
          ? (<><Check className="h-4 w-4" aria-hidden="true" />Showing only these · click to clear</>)
          : none
            ? <span className="text-slate-400">{disabledHint}</span>
            : (<>Show only these<ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" /></>)}
      </div>
    </button>
  );
}

/** Shows which filter is on, with a one-click way to remove it. */
export function ActiveFilter({ label, onClear }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-ink px-3 py-1 text-xs font-medium text-white">
      {label}
      <button type="button" onClick={onClear} className="-mr-1 rounded-full p-0.5 hover:bg-white/20" aria-label={`Clear filter: ${label}`}>
        <X className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

export { Download, RotateCw };
