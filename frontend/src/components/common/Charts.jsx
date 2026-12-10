import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { compactMoney, money } from '../../utils/format.js';
import Card from '../ui/Card.jsx';
import EmptyState from '../ui/EmptyState.jsx';

const NAVY = '#173761';
const GREEN = '#16a34a';
const PALETTE = ['#173761', '#16a34a', '#2f5a94', '#f59e0b', '#8b5cf6', '#ef4444', '#0ea5e9', '#64748b'];

const hasData = (data, key = 'value') => data?.some((d) => Number(d[key]) > 0);

export function TrendChart({ title, data, isMoney = false, color = GREEN, height = 260, action }) {
  return (
    <Card title={title} action={action}>
      {!hasData(data) ? <EmptyState title="No data yet" message="This chart fills in as activity happens." /> : (
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
            <defs>
              <linearGradient id={`g-${title}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.25} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={isMoney ? 56 : 32} tickFormatter={isMoney ? compactMoney : undefined} allowDecimals={false} />
            <Tooltip formatter={(v) => (isMoney ? money(v) : v)} />
            <Area type="monotone" dataKey="value" name={title} stroke={color} strokeWidth={2} fill={`url(#g-${title})`} />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

export function BarsChart({ title, data, dataKey = 'value', nameKey = 'month', isMoney = false, color = NAVY, height = 260, horizontal = false }) {
  return (
    <Card title={title}>
      {!hasData(data, dataKey) ? <EmptyState title="No data yet" /> : (
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ left: horizontal ? 24 : 0, right: 8, top: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={horizontal} horizontal={!horizontal} />
            {horizontal ? (
              <>
                <XAxis type="number" tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
                <YAxis type="category" dataKey={nameKey} tick={{ fontSize: 12, fill: '#64748b' }} width={120} />
              </>
            ) : (
              <>
                <XAxis dataKey={nameKey} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={isMoney ? compactMoney : undefined} allowDecimals={false} width={isMoney ? 56 : 32} />
              </>
            )}
            <Tooltip formatter={(v) => (isMoney ? money(v) : v)} />
            <Bar dataKey={dataKey} name={title} fill={color} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

export function DonutChart({ title, data, nameKey = 'name', dataKey = 'value', height = 260 }) {
  return (
    <Card title={title}>
      {!hasData(data, dataKey) ? <EmptyState title="No data yet" /> : (
        <ResponsiveContainer width="100%" height={height}>
          <PieChart>
            <Pie data={data} dataKey={dataKey} nameKey={nameKey} innerRadius={55} outerRadius={90} paddingAngle={2}>
              {data.map((d, i) => <Cell key={d[nameKey]} fill={PALETTE[i % PALETTE.length]} />)}
            </Pie>
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
          </PieChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}
