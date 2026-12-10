import { useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { errorMessage } from '../../../services/api.js';
import AnimatedNumber from '../../motion/AnimatedNumber.jsx';

/** Sort state stored in the URL (?sort=&dir=) for server-sorted admin tables. */
export function useUrlSort(params, setParams, fallback = { key: 'created', dir: 'desc' }) {
  const sort = useMemo(() => ({ key: params.sort || fallback.key, dir: params.dir || fallback.dir }), [params.sort, params.dir]); // eslint-disable-line react-hooks/exhaustive-deps
  const onSort = useCallback((s) => setParams({ sort: s.key, dir: s.dir }), [setParams]);
  return [sort, onSort];
}

/** Run an API action with a toast; returns true on success. */
export async function runAction(fn, success) {
  try {
    const res = await fn();
    toast.success(typeof success === 'function' ? success(res) : (res?.message || success));
    return true;
  } catch (err) {
    toast.error(errorMessage(err));
    return false;
  }
}

/** Small stat used in drawers. */
export function MiniStat({ label, value }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-0.5 truncate text-base font-semibold tabular-nums text-slate-900"><AnimatedNumber value={value} /></p>
    </div>
  );
}

export function SectionTitle({ children }) {
  return <h3 className="mb-2 mt-6 text-sm font-semibold text-slate-900 first:mt-0">{children}</h3>;
}

/** Humanise an activity action key: "admin.user_suspended" -> "User suspended". */
export function actionLabel(action = '') {
  const [, rest = action] = action.split('.');
  const s = (rest || action).replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
