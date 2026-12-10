import { useCountUp, useInView } from '../../hooks/useMotion.js';

const NUM = /^(\D*?)(-?\d[\d,]*(?:\.\d+)?)(.*)$/s;

/** Split "₹1,20,000", "4.8 ★", "12%" or 42 into prefix / number / suffix; null if there is no number. */
function parse(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? { pre: '', n: value, post: '', dec: Number.isInteger(value) ? 0 : 1, grouped: true } : null;
  if (typeof value !== 'string') return null;
  const m = value.match(NUM);
  if (!m) return null;
  const raw = m[2];
  const dec = raw.includes('.') ? raw.split('.')[1].length : 0;
  return { pre: m[1], n: Number(raw.replace(/,/g, '')), post: m[3], dec, grouped: raw.includes(',') || Math.abs(Number(raw.replace(/,/g, ''))) >= 1000 };
}

/**
 * Shows `value` counting up from 0 the first time it scrolls into view, keeping any currency
 * symbol or unit around the number. Anything that is not a number (elements, "—") renders as is.
 */
export default function AnimatedNumber({ value }) {
  const p = parse(value);
  const [ref, inView] = useInView();
  const v = useCountUp(p ? p.n : 0, { start: inView && !!p, duration: 800 });
  if (!p) return value ?? null;
  const shown = p.grouped
    ? v.toLocaleString('en-IN', { minimumFractionDigits: p.dec, maximumFractionDigits: p.dec })
    : v.toFixed(p.dec);
  return (
    <span ref={ref}>
      <span className="sr-only">{String(value)}</span>
      <span aria-hidden="true">{p.pre}{shown}{p.post}</span>
    </span>
  );
}
