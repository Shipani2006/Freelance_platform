import { useId, useMemo } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3 } from 'lucide-react';
import Card from '../ui/Card.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { inr, inrCompact, numCompact } from '../ui/formatters.js';

const NAVY = '#173761';
const GREEN = '#16a34a';
// Categorical order validated for CVD separation and contrast on white (see dataviz validator).
export const PALETTE = ['#2f5a94', '#16a34a', '#7c3aed', '#d97706', '#0891b2', '#db2777', '#4d7c0f', '#9333ea'];

const AXIS = { fontSize: 12, fill: '#5b6678' };
const GRID = '#e9edf3';

const hasData = (data, key = 'value') => data?.some((d) => Number(d[key]) > 0);
const fmtValue = (v, isMoney) => (isMoney ? inr(v) : Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }));
const fmtAxis = (isMoney) => (v) => (isMoney ? inrCompact(v) : numCompact(v));

function ChartTooltip({ active, payload, label, isMoney, seriesName }) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lift">
      {label !== undefined && <p className="mb-0.5 font-medium text-ink-500">{label}</p>}
      <p className="flex items-center gap-2 text-ink-800">
        <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.payload?.fill }} aria-hidden="true" />
        <span>{seriesName || p.name}</span>
        <b className="num ml-auto pl-3 text-sm text-ink-900">{fmtValue(p.value, isMoney)}</b>
      </p>
    </div>
  );
}

/** Headline total shown in the card header area. */
function Headline({ value, isMoney, caption }) {
  return (
    <div className="mb-3 flex items-baseline gap-2">
      <span className="num font-display text-2xl font-bold text-ink-900" title={isMoney ? inr(value) : undefined}>{isMoney ? inrCompact(value) : Number(value).toLocaleString('en-IN')}</span>
      {caption && <span className="text-xs text-ink-500">{caption}</span>}
    </div>
  );
}

const Empty = ({ message }) => <EmptyState compact icon={BarChart3} title="No data yet" message={message || 'This chart fills in as activity happens.'} />;

/**
 * Area chart over time. data = [{ month, value }].
 * Props: title, data, isMoney, color, height, action, subtitle, showTotal (default true), xKey.
 */
export function TrendChart({ title, data, isMoney = false, color = GREEN, height = 260, action, subtitle, showTotal = true, xKey = 'month' }) {
  const gid = `trend-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const total = useMemo(() => (data || []).reduce((s, d) => s + Number(d.value || 0), 0), [data]);
  const few = (data?.length || 0) <= 3;
  return (
    <Card title={title} subtitle={subtitle} action={action}>
      {!hasData(data) ? <Empty /> : (
        <>
          {showTotal && <Headline value={total} isMoney={isMoney} caption={`total over ${data.length} month${data.length === 1 ? '' : 's'}`} />}
          <div role="img" aria-label={`${title}: ${data.map((d) => `${d[xKey]} ${fmtValue(d.value, isMoney)}`).join(', ')}`}>
            <ResponsiveContainer width="100%" height={height}>
              <AreaChart data={data} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey={xKey} tick={AXIS} axisLine={false} tickLine={false} tickMargin={8} padding={few ? { left: 24, right: 24 } : { left: 4, right: 4 }} />
                <YAxis tick={AXIS} axisLine={false} tickLine={false} width={isMoney ? 56 : 36} tickFormatter={fmtAxis(isMoney)} allowDecimals={false} tickCount={5} />
                <Tooltip content={<ChartTooltip isMoney={isMoney} seriesName={title} />} cursor={{ stroke: '#aec3df', strokeWidth: 1, strokeDasharray: '4 4' }} />
                <Area
                  type="monotone"
                  dataKey="value"
                  name={title}
                  stroke={color}
                  strokeWidth={2}
                  fill={`url(#${gid})`}
                  fillOpacity={1}
                  animationDuration={800}
                  animationEasing="ease-out"
                  dot={few || data.length <= 8 ? { r: 3.5, fill: '#fff', stroke: color, strokeWidth: 2 } : false}
                  activeDot={{ r: 5, fill: color, stroke: '#fff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </Card>
  );
}

/**
 * Bar chart. Props: title, data, dataKey, nameKey, isMoney, color, height, horizontal, subtitle, action.
 */
export function BarsChart({ title, data, dataKey = 'value', nameKey = 'month', isMoney = false, color = NAVY, height = 260, horizontal = false, subtitle, action }) {
  const rows = data || [];
  const autoHeight = horizontal ? Math.max(160, rows.length * 40 + 30) : height;
  return (
    <Card title={title} subtitle={subtitle} action={action}>
      {!hasData(rows, dataKey) ? <Empty /> : (
        <div role="img" aria-label={`${title}: ${rows.map((d) => `${d[nameKey]} ${fmtValue(d[dataKey], isMoney)}`).join(', ')}`}>
          <ResponsiveContainer width="100%" height={horizontal ? Math.min(autoHeight, 420) : height}>
            <BarChart data={rows} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ left: horizontal ? 8 : 0, right: 16, top: 8, bottom: 0 }} barCategoryGap={horizontal ? 10 : '28%'}>
              <CartesianGrid stroke={GRID} vertical={horizontal} horizontal={!horizontal} />
              {horizontal ? (
                <>
                  <XAxis type="number" tick={AXIS} axisLine={false} tickLine={false} tickFormatter={fmtAxis(isMoney)} allowDecimals={false} />
                  <YAxis type="category" dataKey={nameKey} tick={AXIS} axisLine={false} tickLine={false} width={120}
                    tickFormatter={(v) => (String(v).length > 16 ? `${String(v).slice(0, 15)}…` : v)} />
                </>
              ) : (
                <>
                  <XAxis dataKey={nameKey} tick={AXIS} axisLine={false} tickLine={false} tickMargin={8} interval="preserveStartEnd" />
                  <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={fmtAxis(isMoney)} allowDecimals={false} width={isMoney ? 56 : 36} tickCount={5} />
                </>
              )}
              <Tooltip content={<ChartTooltip isMoney={isMoney} seriesName={title} />} cursor={{ fill: 'rgba(47,90,148,.06)' }} />
              <Bar dataKey={dataKey} name={title} fill={color} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={horizontal ? 22 : 34} animationDuration={700} animationEasing="ease-out" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

/**
 * Donut with total in the centre and a legend that lists values and shares (identity never by colour alone).
 * Props: title, data, nameKey, dataKey, height, isMoney, subtitle, action.
 */
export function DonutChart({ title, data, nameKey = 'name', dataKey = 'value', height = 220, isMoney = false, subtitle, action }) {
  const rows = (data || []).filter((d) => Number(d[dataKey]) > 0);
  const total = rows.reduce((s, d) => s + Number(d[dataKey]), 0);
  // Fold anything beyond 8 slices into "Other" so colours are never cycled.
  const slices = rows.length > 8
    ? [...rows.slice(0, 7), { [nameKey]: 'Other', [dataKey]: rows.slice(7).reduce((s, d) => s + Number(d[dataKey]), 0) }]
    : rows;
  return (
    <Card title={title} subtitle={subtitle} action={action}>
      {!hasData(data, dataKey) ? <Empty /> : (
        <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,180px)_1fr]">
          <div className="relative mx-auto w-full max-w-[200px]">
            <ResponsiveContainer width="100%" height={height - 40}>
              <PieChart>
                <Pie data={slices} dataKey={dataKey} nameKey={nameKey} innerRadius="64%" outerRadius="100%" paddingAngle={slices.length > 1 ? 2 : 0} stroke="#fff" strokeWidth={2} startAngle={90} endAngle={-270} animationDuration={800} animationEasing="ease-out">
                  {slices.map((d, i) => <Cell key={d[nameKey]} fill={PALETTE[i]} />)}
                </Pie>
                <Tooltip content={<ChartTooltip isMoney={isMoney} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="num font-display text-xl font-bold text-ink-900">{isMoney ? inrCompact(total) : total.toLocaleString('en-IN')}</span>
              <span className="text-[11px] text-ink-500">total</span>
            </div>
          </div>
          <ul className="space-y-2 text-sm">
            {slices.map((d, i) => (
              <li key={d[nameKey]} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: PALETTE[i] }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-ink-700">{d[nameKey]}</span>
                <span className="num text-ink-900">{isMoney ? inrCompact(d[dataKey]) : Number(d[dataKey]).toLocaleString('en-IN')}</span>
                <span className="num w-10 text-right text-xs text-ink-400">{Math.round((Number(d[dataKey]) / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
