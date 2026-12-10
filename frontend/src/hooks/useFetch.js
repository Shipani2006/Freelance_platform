import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../services/api.js';

/**
 * Load data from an async function. Re-runs when deps change.
 * const { data, meta, loading, error, reload, setData } = useFetch(() => jobService.list(params), [params])
 * The function may return either plain data or { data, meta }.
 */
export default function useFetch(fn, deps = [], { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, meta: null, loading: enabled, error: null });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);

  const load = useCallback(async () => {
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const result = await fnRef.current();
      if (id !== seq.current) return;
      const isPaged = result && typeof result === 'object' && 'meta' in result && 'data' in result;
      setState({ data: isPaged ? result.data : result, meta: isPaged ? result.meta : null, loading: false, error: null });
    } catch (err) {
      if (id !== seq.current) return;
      setState((s) => ({ ...s, loading: false, error: errorMessage(err) }));
    }
  }, []);

  useEffect(() => {
    if (enabled) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, load, ...deps]);

  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), []);
  return { ...state, reload: load, setData };
}
