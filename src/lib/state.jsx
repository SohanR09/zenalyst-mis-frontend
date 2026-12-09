import { createContext, useCallback, useContext, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from './api.js';
import { useApi } from './useApi.js';

// The selected month lives in the URL (?month=2026-07), so a view can be bookmarked or shared,
// and it stays selected when moving between pages. The open trace panel is ?trace=sap:9000045129.
const AppCtx = createContext(null);

export function AppStateProvider({ children }) {
  const [params, setParams] = useSearchParams();
  const monthsQ = useApi(() => api.months(), []);
  const months = monthsQ.data ?? [];
  const urlMonth = params.get('month');
  const month = months.includes(urlMonth) ? urlMonth : months[months.length - 1] ?? null;

  const setParam = useCallback((key, value) => {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (value == null || value === '') p.delete(key); else p.set(key, value);
      return p;
    }, { replace: key === 'trace' });
  }, [setParams]);

  const traceParam = params.get('trace');
  const trace = traceParam && traceParam.includes(':')
    ? { source: traceParam.slice(0, traceParam.indexOf(':')), id: traceParam.slice(traceParam.indexOf(':') + 1) }
    : null;

  const value = useMemo(() => ({
    month,
    months,
    monthsLoading: monthsQ.loading,
    monthsError: monthsQ.error,
    reloadMonths: monthsQ.reload,
    setMonth: (m) => setParam('month', m),
    trace,
    openTrace: (source, id) => setParam('trace', `${source}:${id}`),
    closeTrace: () => setParam('trace', null),
  }), [month, months, monthsQ.loading, monthsQ.error, monthsQ.reload, setParam, traceParam]); // eslint-disable-line react-hooks/exhaustive-deps

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export const useAppState = () => useContext(AppCtx);

/** Guess which system an ID belongs to, for the global search box. */
export function guessSource(id) {
  const s = id.trim().toUpperCase();
  if (/^(RCT|PMT|JNL)-/.test(s)) return 'tally';
  if (/^T\d{8,}/.test(s)) return 'bank';
  if (/^\d{8,}$/.test(s)) return 'sap';
  return null;
}

/**
 * A filter value kept in the URL (?type=duplicate&page=2), so filtered views can be bookmarked,
 * shared and survive a refresh. Changing any filter sends the list back to page 1.
 */
export function useQueryParam(key, def = '') {
  const [params, setParams] = useSearchParams();
  const value = params.get(key) ?? def;
  const set = useCallback((v) => {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (v == null || v === '' || v === def) p.delete(key); else p.set(key, String(v));
      if (key !== 'page') p.delete('page');
      return p;
    }, { replace: true });
  }, [key, def, setParams]);
  return [value, set];
}
