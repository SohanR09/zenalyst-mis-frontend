import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AlertTriangle, BookOpen, Database, FileText, Landmark, LayoutDashboard, Link2, Menu, PanelLeftClose, NotebookText, PanelLeftOpen, Scale, Search, WandSparkles, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { guessSource, useAppState } from '../lib/state.jsx';
import { monthLabel } from '../lib/format.js';
import TraceDrawer from './TraceDrawer.jsx';
import { LoadingBlock } from './ui.jsx';
import { prefetch } from '../routes.js';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/exceptions', label: 'Exceptions', icon: AlertTriangle },
  { to: '/matches', label: 'Reconciliation', icon: Link2 },
  { to: '/invoices', label: 'Invoices (SAP)', icon: FileText },
  { to: '/vouchers', label: 'Vouchers (Tally)', icon: BookOpen },
  { to: '/bank', label: 'Bank lines', icon: Landmark },
  { to: '/bank-reconciliation', label: 'Bank reconciliation', icon: Scale },
  { to: '/rules', label: 'Rule engine', icon: WandSparkles },
  { to: '/runs', label: 'Runs & data quality', icon: Database },
  { to: '/docs', label: 'Docs', icon: NotebookText },
];

const COLLAPSE_KEY = 'mis.sidebarCollapsed';
function readCollapsed() {
  try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
}
function saveCollapsed(v) {
  try { localStorage.setItem(COLLAPSE_KEY, v ? '1' : '0'); } catch { /* storage blocked: keep it in memory only */ }
}

/* Label shown to the right of an icon when the sidebar is collapsed (hover or keyboard focus). */
function SideTip({ children }) {
  return (
    <span aria-hidden="true"
      className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 -translate-x-1 whitespace-nowrap rounded-md bg-ink px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
      <span className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45 bg-ink" />
      {children}
    </span>
  );
}

function MonthPicker() {
  const { month, months, setMonth, monthsLoading } = useAppState();
  if (!months.length) return <span className="text-sm text-slate-400">{monthsLoading ? 'Loading months…' : 'No data'}</span>;
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="hidden text-slate-500 sm:inline">Month</span>
      <select className="input w-auto min-w-[150px] py-1.5 font-medium" value={month ?? ''} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
        {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
      </select>
    </label>
  );
}

function GlobalSearch() {
  const { openTrace } = useAppState();
  const [v, setV] = useState('');
  const [hint, setHint] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const id = v.trim();
    const src = guessSource(id);
    if (!src) { setHint('Enter a SAP document no (9000045129), voucher (RCT-0417) or bank txn (T26070400053)'); return; }
    setHint('');
    openTrace(src, id.toUpperCase().startsWith('T') || /^(RCT|PMT|JNL)/i.test(id) ? id.toUpperCase() : id);
  };
  return (
    <form onSubmit={submit} className="relative w-full min-w-0 sm:max-w-xs" role="search">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input className="input min-w-0 py-1.5 pl-8 text-sm" placeholder="Trace an ID: RCT-0417, 9000045129…" value={v} onChange={(e) => setV(e.target.value)} aria-label="Trace a record by ID" />
      {hint && <div className="absolute left-0 top-full z-30 mt-1 w-72 rounded-md border border-slate-200 bg-white p-2 text-xs text-slate-600 shadow">{hint}</div>}
    </form>
  );
}

function ApiStatus() {
  const [s, setS] = useState({ ok: null, run: null });
  useEffect(() => {
    let alive = true;
    const check = () => api.health()
      .then((h) => alive && setS({ ok: true, run: h.latest_run }))
      .catch(() => alive && setS({ ok: false, run: null }));
    check();
    const t = setInterval(check, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  const color = s.ok === null ? 'bg-slate-300' : s.ok ? 'bg-brand' : 'bg-rose-500';
  const text = s.ok === null ? 'Checking API' : s.ok ? (s.run ? `API online · run #${s.run.id}` : 'API online · no run yet') : 'API offline';
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-500" title={text}><span className={`h-2 w-2 rounded-full ${color}`} />{text}</span>;
}

export default function Layout() {
  const { month, monthsError, reloadMonths } = useAppState();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  const search = month ? `?month=${month}` : '';

  const [collapsed, setCollapsed] = useState(readCollapsed);
  const toggleCollapsed = () => setCollapsed((c) => { saveCollapsed(!c); return !c; });

  const renderNav = (mini = false) => (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={{ pathname: to, search }} end={end} onMouseEnter={() => prefetch(to)} onFocus={() => prefetch(to)}
          className={({ isActive }) => `group relative flex items-center rounded-lg py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-brand ${mini ? 'justify-center px-0' : 'gap-2.5 px-3'} ${isActive ? 'bg-ink text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'}`}>
          <Icon className={`flex-none ${mini ? 'h-5 w-5' : 'h-4 w-4'}`} aria-hidden="true" />
          {mini ? <><span className="sr-only">{label}</span><SideTip>{label}</SideTip></> : label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className={`min-h-screen lg:grid lg:transition-[grid-template-columns] lg:duration-200 ${collapsed ? 'lg:grid-cols-[68px_minmax(0,1fr)]' : 'lg:grid-cols-[232px_minmax(0,1fr)]'}`}>
      <aside className="hidden border-r border-slate-200 bg-white lg:relative lg:z-30 lg:block">
        <div className={`sticky top-0 flex h-screen flex-col gap-6 py-4 ${collapsed ? 'px-2.5' : 'px-4'}`}>
          <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between gap-2'}`}>
            <Brand iconOnly={collapsed} />
            {!collapsed && (
              <button type="button" onClick={toggleCollapsed} title="Collapse sidebar" aria-label="Collapse sidebar" aria-expanded="true"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </div>
          {renderNav(collapsed)}
          <div className="mt-auto">
            {collapsed ? (
              <button type="button" onClick={toggleCollapsed} aria-label="Expand sidebar" aria-expanded="false"
                className="group relative flex w-full justify-center rounded-lg py-2 text-slate-500 hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                <PanelLeftOpen className="h-5 w-5" />
                <SideTip>Expand sidebar</SideTip>
              </button>
            ) : (
              <p className="text-xs leading-relaxed text-slate-400">SAP invoices, Tally vouchers and the bank statement, reconciled. Click any ID to trace it.</p>
            )}
          </div>
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-30 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-ink/30" onClick={() => setOpen(false)} aria-label="Close menu" />
          <div className="relative h-full w-64 bg-white p-4 shadow-xl">
            <div className="mb-6 flex items-center justify-between"><Brand /><button type="button" className="btn px-2" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-4 w-4" /></button></div>
            {renderNav(false)}
          </div>
        </div>
      )}

      <div className="min-w-0">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
            <button type="button" className="btn px-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
            <div className="lg:hidden"><Brand small /></div>
            <MonthPicker />
            <div className="flex w-full min-w-0 items-center justify-end gap-4 sm:ml-auto sm:w-auto sm:flex-1">
              <GlobalSearch />
              <span className="hidden md:inline"><ApiStatus /></span>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
          {monthsError && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">
              <span>{monthsError.message}</span>
              <button type="button" className="btn" onClick={reloadMonths}>Try again</button>
            </div>
          )}
          <Suspense fallback={<LoadingBlock className="h-80" label="Loading the page…" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <TraceDrawer />
    </div>
  );
}

function Brand({ small = false, iconOnly = false }) {
  return (
    <div className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" className={small ? 'h-7 w-7' : 'h-8 w-8'} aria-hidden="true"><rect width="32" height="32" rx="7" fill="#0b0b10" /><path d="M8 20l5-5 4 4 7-8" fill="none" stroke="#00a862" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <div className={iconOnly ? 'sr-only' : 'leading-tight'}>
        <div className="font-display text-[15px] font-bold">Mini MIS</div>
        {!small && <div className="text-[11px] text-slate-500">Zenalyst take-home</div>}
      </div>
    </div>
  );
}
