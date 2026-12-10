import { useEffect, useRef, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/** True when the visitor asked the OS for less motion. Updates live. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(QUERY);
    if (!mq) return undefined;
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

/**
 * [ref, inView] — becomes true once the element scrolls into view and stays true.
 * Falls back to true after `fallbackMs` (or immediately without IntersectionObserver),
 * so content driven by it can never stay hidden.
 */
export function useInView({ rootMargin = '0px 0px -10% 0px', fallbackMs = 1500 } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (inView) return undefined;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setInView(true); return undefined; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setInView(true);
    }, { rootMargin });
    io.observe(el);
    const t = setTimeout(() => setInView(true), fallbackMs);
    return () => { io.disconnect(); clearTimeout(t); };
  }, [inView, rootMargin, fallbackMs]);
  return [ref, inView];
}

const easeOut = (t) => 1 - (1 - t) ** 3;

/** Animates a number from its previous value to `target` once `start` is true. */
export function useCountUp(target, { start = true, duration = 900 } = {}) {
  const reduced = useReducedMotion();
  const to = Number(target) || 0;
  const [value, setValue] = useState(reduced ? to : 0);
  const from = useRef(reduced ? to : 0);
  useEffect(() => {
    if (!start) return undefined;
    if (reduced) { from.current = to; setValue(to); return undefined; }
    const begin = from.current;
    let raf;
    let t0;
    const step = (now) => {
      if (t0 === undefined) t0 = now;
      const p = Math.min(1, (now - t0) / duration);
      const v = begin + (to - begin) * easeOut(p);
      setValue(v);
      from.current = v;
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, start, duration, reduced]);
  return value;
}

/**
 * Steps an index 0..length-1 every `interval` ms, looping. Pauses while the tab is hidden.
 * With reduced motion it stays on `staticIndex`.
 */
export function useCycle(length, { interval = 2400, staticIndex = 0, enabled = true } = {}) {
  const reduced = useReducedMotion();
  const [i, setI] = useState(staticIndex);
  const active = enabled && !reduced && length > 1;
  useEffect(() => {
    if (!active) { setI(staticIndex); return undefined; }
    const id = setInterval(() => { if (!document.hidden) setI((x) => (x + 1) % length); }, interval);
    return () => clearInterval(id);
  }, [active, length, interval, staticIndex]);
  return i;
}

/**
 * Position of a sliding tab indicator under/behind the active tab.
 * `refs` is a ref holding the tab elements by index. Returns a style object (null until measured);
 * the first placement is instant, later moves animate via the caller's transition classes.
 */
export function useTabIndicator(refs, activeIndex, deps = []) {
  const [box, setBox] = useState(null);
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    const el = refs.current?.[activeIndex];
    if (!el) { setBox(null); return undefined; }
    const measure = () => setBox({ left: el.offsetLeft, width: el.offsetWidth, top: el.offsetTop, height: el.offsetHeight });
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    if (el.parentElement) ro?.observe(el.parentElement);
    const t = requestAnimationFrame(() => setAnimate(true));
    return () => { ro?.disconnect(); cancelAnimationFrame(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, ...deps]);
  return { style: box, animate };
}
