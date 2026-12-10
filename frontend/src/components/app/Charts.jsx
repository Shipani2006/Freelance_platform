import { useId } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { compactMoney, money, titleCase } from '../../utils/format.js';
import { INK, OTHER, SERIES, STATUS_COLOR, foldOther } from './tokens.js';

const axisTick = { fontSize: 12, fill: INK.muted };
const fmt = (isMoney) => (v) => (isMoney ? money(v) : Number(v).toLocaleString('en-IN'));
const has = (data, keys) => Array.isArray(data) && data.some((d) => keys.some((k) => Number(d[k]) > 0));

export function ChartEmpty({ message = 'This chart fills in as activity happens.', height = 220 }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 text-center" style={{ height }}>
      <BarChart3 className="h-6 w-6 text-slate-300" />
      <p className="mt-2 max-w-xs text-sm text-slate-500">{message}</p>
    </div>
  );
}

function TipBox({ active, payload, label, isMoney, total }) {
  if (!active || !payload?.length) return null;
  const sum = payload.reduce((s, p) => s + Number(p.value || 0), 0);
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-slate-800">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center justify-between gap-4 text-slate-600">
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: p.color || p.fill }} />{p.name}</span>
          <span className="font-semibold tabular-nums text-slate-900">{fmt(isMoney)(p.value)}</span>
        </p>
      ))}
      {total && payload.length > 1 && <p className="mt-1 flex justify-between gap-4 border-t border-slate-100 pt-1 text-slate-500"><span>Total</span><span className="font-semibold tabular-nums text-slate-900">{fmt(isMoney)(sum)}</span></p>}
    </div>
  );
}

/**
 * Monthly bars: one or more series (stacked when `stacked`). Bars, not areas, so a single busy month
 * reads as one tall bar instead of a spike-shaped blob.
 * series: [{ key, label, color }]
 */
export function MonthlyBars({ data, series, isMoney = false, stacked = false, height = 260, xKey = 'month', empty }) {
  const keys = series.map((s) => s.key);
  if (!has(data, keys)) return <ChartEmpty height={height} message={empty} />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ left: 0, right: 4, top: 8, bottom: 0 }} barGap={2} barCategoryGap="22%">
        <CartesianGrid stroke={INK.grid} vertical={false} />
        <XAxis dataKey={xKey} tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
        <YAxis tick={axisTick} axisLine={false} tickLine={false} width={isMoney ? 56 : 32} tickFormatter={isMoney ? compactMoney : undefined} allowDecimals={false} />
        <Tooltip cursor={{ fill: 'rgba(148,163,184,.12)' }} content={<TipBox isMoney={isMoney} total={stacked} />} />
        {series.length > 1 && <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: INK.body, paddingTop: 8 }} />}
        {series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            fill={s.color || SERIES[i]}
            stackId={stacked ? 'a' : undefined}
            stroke="#fff"
            strokeWidth={stacked ? 1 : 0}
            radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : 0}
            maxBarSize={stacked ? 28 : 22}
            animationDuration={700}
            animationEasing="ease-out"
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Line/area trend for a single cumulative or smooth series. */
export function TrendArea({ data, dataKey = 'value', label = 'Value', color = SERIES[0], isMoney = false, height = 240, xKey = 'month', empty }) {
  const id = useId().replace(/:/g, '');
  if (!has(data, [dataKey])) return <ChartEmpty height={height} message={empty} />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <defs>
          <linearGradient id={`ta-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.18} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={INK.grid} vertical={false} />
        <XAxis dataKey={xKey} tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
        <YAxis tick={axisTick} axisLine={false} tickLine={false} width={isMoney ? 56 : 32} tickFormatter={isMoney ? compactMoney : undefined} allowDecimals={false} />
        <Tooltip content={<TipBox isMoney={isMoney} />} cursor={{ stroke: INK.faint, strokeDasharray: '3 3' }} />
        <Area type="monotone" dataKey={dataKey} name={label} stroke={color} strokeWidth={2} fill={`url(#ta-${id})`} animationDuration={800} animationEasing="ease-out" activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/**
 * Horizontal ranked bars rendered in HTML (labels never clip, works at any width).
 * rows: [{ name, value }]
 */
export function RankedBars({ rows = [], isMoney = false, color = SERIES[0], limit = 6, empty = 'Nothing to rank yet.', colorBy }) {
  const list = foldOther(rows.filter((r) => Number(r.value) > 0), limit);
  if (!list.length) return <ChartEmpty height={140} message={empty} />;
  const max = Math.max(...list.map((r) => Number(r.value)));
  return (
    <ul className="space-y-3">
      {list.map((r) => (
        <li key={r.name} title={`${r.name}: ${fmt(isMoney)(r.value)}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-slate-700">{colorBy === 'status' ? titleCase(r.name) : r.name}</span>
            <span className="shrink-0 font-semibold tabular-nums text-slate-900">{isMoney ? compactMoney(r.value) : Number(r.value).toLocaleString('en-IN')}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="fh-bar h-full rounded-full"
              style={{ width: `${Math.max(2, (Number(r.value) / max) * 100)}%`, background: r.other ? OTHER : colorBy === 'status' ? (STATUS_COLOR[r.name] || OTHER) : color }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * One horizontal bar split into labelled segments (status mix, money mix). Each segment
 * is listed below with its value so colour is never the only cue.
 * segments: [{ key, label, value, color }]
 */
export function SegmentBar({ segments, isMoney = false, height = 'h-3', showLegend = true, emptyLabel = 'Nothing yet' }) {
  const items = segments.filter((s) => Number(s.value) > 0);
  const total = items.reduce((s, x) => s + Number(x.value), 0);
  return (
    <div>
      <div className={`fh-bar flex ${height} w-full gap-0.5 overflow-hidden rounded-full bg-slate-100`} role="img" aria-label={items.map((s) => `${s.label} ${fmt(isMoney)(s.value)}`).join(', ') || emptyLabel}>
        {items.map((s) => (
          <div key={s.key} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(Number(s.value) / total) * 100}%`, background: s.color }} title={`${s.label}: ${fmt(isMoney)(s.value)}`} />
        ))}
      </div>
      {showLegend && (
        <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4">
          {segments.map((s) => (
            <li key={s.key} className="min-w-0">
              <span className="flex items-center gap-1.5 text-slate-500"><span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: s.color }} />{s.label}</span>
              <span className="mt-0.5 block truncate text-sm font-semibold tabular-nums text-slate-900">{isMoney ? money(s.value) : Number(s.value || 0).toLocaleString('en-IN')}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Status distribution from [{name,value}] rows, as a SegmentBar. */
export function StatusMix({ rows = [], order }) {
  const sorted = order ? order.map((k) => rows.find((r) => r.name === k) || { name: k, value: 0 }) : rows;
  return <SegmentBar segments={sorted.map((r) => ({ key: r.name, label: titleCase(r.name), value: Number(r.value), color: STATUS_COLOR[r.name] || OTHER }))} />;
}

/** Rating category breakdown: 0-5 scale bars. */
export function RatingBars({ items }) {
  return (
    <ul className="space-y-3">
      {items.map((r) => (
        <li key={r.name}>
          <div className="mb-1 flex justify-between text-sm"><span className="text-slate-600">{titleCase(r.name)}</span><span className="font-semibold tabular-nums">{Number(r.value || 0).toFixed(1)}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="fh-bar h-full rounded-full bg-amber-400" style={{ width: `${(Number(r.value || 0) / 5) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** Tiny inline trend, used inside KPI tiles. */
export function Sparkline({ values = [], color = SERIES[0], width = 96, height = 28 }) {
  if (values.length < 2 || !values.some((v) => v > 0)) return null;
  const max = Math.max(...values, 1);
  const step = width / (values.length - 1);
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(height - 2 - (v / max) * (height - 4)).toFixed(1)}`).join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="overflow-visible">
      <polyline className="fh-draw" pathLength="1" points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={(values.length - 1) * step} cy={height - 2 - (values[values.length - 1] / max) * (height - 4)} r="2.5" fill={color} />
    </svg>
  );
}

/** Convert API month series to a single row-per-month table for multi-series charts. */
export function mergeSeries(map) {
  const keys = Object.keys(map);
  const base = map[keys[0]] || [];
  return base.map((row, i) => Object.fromEntries([['month', row.month], ['key', row.key], ...keys.map((k) => [k, Number(map[k]?.[i]?.value || 0)])]));
}
