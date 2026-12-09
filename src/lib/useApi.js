import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Runs an async loader whenever deps change. Keeps the previous data while reloading
 * (no flicker when a filter changes) and ignores answers that arrive out of order.
 */
export function useApi(loader, deps) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [tick, setTick] = useState(0);
  const seq = useRef(0);
  useEffect(() => {
    const mine = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    loader()
      .then((data) => { if (mine === seq.current) setState({ data, loading: false, error: null }); })
      .catch((error) => { if (mine === seq.current) setState((s) => ({ data: s.data, loading: false, error })); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

/** Value that only updates after the user stops typing for `ms`. */
export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
