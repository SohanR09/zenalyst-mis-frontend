const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numFmt = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const intFmt = new Intl.NumberFormat('en-IN');

const bad = (v) => v === null || v === undefined || Number.isNaN(Number(v));

/** Exact rupees with Indian grouping: ₹4,96,32,299.00 (same value as the output files). */
export const inr = (v) => (bad(v) ? '—' : inrFmt.format(Number(v)));
/** Plain 2-decimal number with Indian grouping, no symbol: 16,11,944.26 */
export const amount = (v) => (bad(v) ? '—' : numFmt.format(Number(v)));
export const int = (v) => (bad(v) ? '—' : intFmt.format(Number(v)));

/** Short form for axes and badges: ₹4.96 Cr, ₹38.3 L */
export function compactInr(v) {
  if (bad(v)) return '—';
  const n = Number(v);
  const a = Math.abs(n);
  const s = n < 0 ? '−' : '';
  if (a >= 1e7) return `${s}₹${(a / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `${s}₹${(a / 1e5).toFixed(1)} L`;
  if (a >= 1e3) return `${s}₹${(a / 1e3).toFixed(1)} K`;
  return `${s}₹${a.toFixed(0)}`;
}

export function monthLabel(m, style = 'long') {
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1));
  return d.toLocaleString('en-IN', { month: style, year: 'numeric', timeZone: 'UTC' });
}

export const shortMonth = (m) => monthLabel(m, 'short');

export function dateLabel(d) {
  if (!d) return '—';
  const s = String(d).slice(0, 10);
  const dt = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(dt.getTime()) ? s : dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function dateTimeLabel(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Last day of a "YYYY-MM" month as "YYYY-MM-DD". */
export function monthEnd(m) {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return `${m}-${String(d).padStart(2, '0')}`;
}

/** Change from previous to current, as a signed percentage. */
export function pctChange(cur, prev) {
  if (bad(cur) || bad(prev) || Number(prev) === 0) return null;
  return ((Number(cur) - Number(prev)) / Math.abs(Number(prev))) * 100;
}
