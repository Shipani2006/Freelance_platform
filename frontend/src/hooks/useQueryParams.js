import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Filters stored in the URL (shareable, survives refresh). Setting a filter resets page to 1. */
export default function useQueryParams(defaults = {}) {
  const [sp, setSp] = useSearchParams();
  const params = useMemo(() => ({ ...defaults, ...Object.fromEntries(sp.entries()) }), [sp]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = useCallback((patch, { keepPage = false } = {}) => {
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(patch).forEach(([k, v]) => {
        if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) next.delete(k);
        else next.set(k, Array.isArray(v) ? v.join(',') : String(v));
      });
      if (!keepPage && !('page' in patch)) next.delete('page');
      return next;
    }, { replace: true });
  }, [setSp]);

  const clear = useCallback(() => setSp(new URLSearchParams(), { replace: true }), [setSp]);
  return [params, set, clear];
}
