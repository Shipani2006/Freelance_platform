import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Download, FileText, Wallet, TrendingUp, Lock, RotateCcw, Briefcase, Users, CheckCircle2, ShieldAlert, Send, Percent, Receipt,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { reportService } from '../../services/reviewService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../../components/ui/Button.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { AppHeader, EmptyBlock, ErrorBlock, Kpi, Panel } from '../../components/app/Blocks.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import { MonthlyBars, RankedBars, RatingBars, StatusMix, mergeSeries } from '../../components/app/Charts.jsx';
import DataTable, { sortRows } from '../../components/app/DataTable.jsx';
import { MONEY, SERIES } from '../../components/app/tokens.js';
import { date, money, titleCase } from '../../utils/format.js';

const PERIODS = [3, 6, 12, 24];
const MONEY_COLS = ['gross', 'fee', 'net', 'amount'];
const vals = (series = []) => series.map((p) => Number(p.value));
const sum = (series = []) => series.reduce((s, p) => s + Number(p.value || 0), 0);

function PeriodPicker({ value, onChange }) {
  return (
    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1" role="radiogroup" aria-label="Report period">
      {PERIODS.map((m) => (
        <button key={m} type="button" role="radio" aria-checked={value === m} onClick={() => onChange(m)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium tabular-nums ${value === m ? 'bg-navy-800 text-white' : 'text-slate-600 hover:text-slate-900'}`}>
          {m < 12 ? `${m}M` : m === 12 ? '1Y' : '2Y'}
        </button>
      ))}
    </div>
  );
}

function config(role, s, ch) {
  if (role === 'freelancer') {
    return {
      kpis: [
        { label: 'Net earnings', value: money(s.earned), icon: Wallet, tone: 'green', hint: `${money(s.fees)} in fees` },
        { label: 'Held for you', value: money(s.pending), icon: Lock, tone: 'violet', hint: 'Released on client approval' },
        { label: 'Proposals sent', value: s.proposals, icon: Send, tone: 'blue', trend: vals(ch.proposals), hint: `${s.accepted} accepted · ${s.success_rate}% win rate` },
        { label: 'Projects completed', value: s.completed, icon: CheckCircle2, tone: 'navy', hint: 'In this period' },
      ],
      main: { title: 'Monthly net earnings', desc: 'Released to you after platform fees.', data: ch.earnings, series: [{ key: 'value', label: 'Net earnings', color: MONEY.released.color }], isMoney: true },
      second: { title: 'Proposals sent per month', data: ch.proposals, series: [{ key: 'value', label: 'Proposals', color: SERIES[0] }] },
      mixes: [
        { title: 'Proposals by status', rows: ch.proposalsByStatus, order: ['submitted', 'viewed', 'shortlisted', 'accepted', 'rejected', 'withdrawn'] },
        { title: 'Contracts by status', rows: ch.contractsByStatus, order: ['pending', 'active', 'disputed', 'completed', 'cancelled'] },
      ],
      ranks: [{ title: 'Top clients by earnings', rows: ch.topClients, isMoney: true, color: MONEY.released.color }],
      ratings: ch.ratings,
    };
  }
  if (role === 'client') {
    return {
      kpis: [
        { label: 'Spent', value: money(s.spent), icon: Wallet, tone: 'navy', hint: 'Milestones funded in this period' },
        { label: 'Held in escrow', value: money(s.held), icon: Lock, tone: 'violet', hint: 'Awaiting your approval' },
        { label: 'Refunded', value: money(s.refunded), icon: RotateCcw, tone: 'rose', hint: 'Returned to you' },
        { label: 'Jobs posted', value: s.jobs, icon: Briefcase, tone: 'blue', trend: vals(ch.jobsPosted), hint: `${s.proposals} proposals · ${s.hires} hires` },
      ],
      main: { title: 'Monthly spending', desc: 'Milestones you funded, by payment month.', data: ch.spending, series: [{ key: 'value', label: 'Spending', color: SERIES[0] }], isMoney: true },
      second: { title: 'Jobs posted per month', data: ch.jobsPosted, series: [{ key: 'value', label: 'Jobs', color: SERIES[1] }] },
      mixes: [
        { title: 'Jobs by status', rows: ch.jobsByStatus, order: ['draft', 'open', 'paused', 'in_progress', 'completed', 'closed', 'cancelled'] },
        { title: 'Contracts by status', rows: ch.contractsByStatus, order: ['pending', 'active', 'disputed', 'completed', 'cancelled'] },
      ],
      ranks: [
        { title: 'Top freelancers by spend', rows: ch.topFreelancers, isMoney: true, color: SERIES[0] },
        { title: 'Spending by category', rows: ch.byCategory, isMoney: true, color: SERIES[1] },
      ],
    };
  }
  return {
    kpis: [
      { label: 'Platform revenue', value: money(s.revenue), icon: TrendingUp, tone: 'green', hint: 'Fees on released payments' },
      { label: 'Payment volume', value: money(s.volume), icon: Wallet, tone: 'navy', hint: `${money(s.held)} held right now` },
      { label: 'New users', value: s.new_users, icon: Users, tone: 'blue', trend: vals(ch.registrations), hint: `${s.jobs} jobs posted` },
      { label: 'Disputes', value: s.disputes, icon: ShieldAlert, tone: 'rose', hint: `${s.completed} contracts completed · ${money(s.refunded)} refunded` },
    ],
    main: {
      title: 'Payment volume and revenue', desc: 'Funded volume per month, with the platform fee earned on releases.',
      data: mergeSeries({ volume: ch.volume, revenue: ch.revenue }),
      series: [{ key: 'volume', label: 'Volume', color: SERIES[0] }, { key: 'revenue', label: 'Fee revenue', color: MONEY.released.color }], isMoney: true,
    },
    second: { title: 'Sign-ups and jobs per month', data: mergeSeries({ users: ch.registrations, jobs: ch.jobsPosted }), series: [{ key: 'users', label: 'New users', color: SERIES[0] }, { key: 'jobs', label: 'Jobs posted', color: SERIES[1] }] },
    mixes: [
      { title: 'Payments by status', rows: ch.paymentsByStatus, order: ['pending', 'held', 'release_pending', 'released', 'refunded', 'failed'] },
      { title: 'Disputes by status', rows: ch.disputesByStatus, order: ['open', 'under_review', 'awaiting_response', 'resolved', 'rejected'] },
    ],
    ranks: [
      { title: 'Top freelancers by earnings', rows: ch.topFreelancers, isMoney: true, color: MONEY.released.color },
      { title: 'Top clients by spend', rows: ch.topClients, isMoney: true, color: SERIES[0] },
      { title: 'Jobs by category', rows: ch.byCategory, color: SERIES[1] },
    ],
  };
}

export default function Reports() {
  const { user } = useAuth();
  const [params, setParams] = useQueryParams({ months: '12' });
  const months = PERIODS.includes(Number(params.months)) ? Number(params.months) : 12;
  const [exporting, setExporting] = useState(null);
  const [sort, setSort] = useState({ key: 'date', dir: 'desc' });
  const { data, loading, error, reload } = useFetch(() => reportService.get(months), [months]);

  const rows = useMemo(() => sortRows(data?.rows || [], sort, { date: (r) => (r.date ? new Date(r.date).getTime() : null) }), [data, sort]);

  const doExport = async (format) => {
    setExporting(format);
    try { await reportService.export(months, format); toast.success(`${format.toUpperCase()} report downloaded`); } catch (err) { toast.error(errorMessage(err)); } finally { setExporting(null); }
  };

  if (loading && !data) return <PageSkeleton />;
  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;
  const cfg = config(user.role, data.summary, data.charts);
  const cols = data.rows[0] ? Object.keys(data.rows[0]) : [];
  const columns = cols.map((c) => ({
    key: c,
    header: titleCase(c),
    sortable: true,
    align: MONEY_COLS.includes(c) ? 'right' : undefined,
    hideBelow: ['milestone', 'fee', 'gateway'].includes(c) ? 'lg' : undefined,
    className: ['contract', 'milestone'].includes(c) ? 'max-w-[200px] truncate' : undefined,
    render: (r) => (c === 'status' ? <StatusBadge status={r[c]} /> : c === 'date' ? date(r[c]) : MONEY_COLS.includes(c) ? money(r[c]) : c === 'receipt_number' ? <span className="font-mono text-xs">{r[c]}</span> : r[c] ?? '—'),
  }));
  const mainTotal = sum(cfg.main.data.map((d) => ({ value: d[cfg.main.series[0].key] })));

  return (
    <div className={loading ? 'opacity-70 transition-opacity' : ''}>
      <AppHeader title={data.title} subtitle={`Last ${months} months · live figures from the platform database`}
        actions={(
          <>
            <PeriodPicker value={months} onChange={(m) => setParams({ months: String(m) })} />
            <Button variant="secondary" icon={Download} loading={exporting === 'csv'} onClick={() => doExport('csv')}>CSV</Button>
            <Button variant="secondary" icon={FileText} loading={exporting === 'pdf'} onClick={() => doExport('pdf')}>PDF</Button>
          </>
        )} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cfg.kpis.map((k) => <Kpi key={k.label} {...k} />)}</div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title={cfg.main.title} description={cfg.main.desc}
          action={<span className="text-sm font-semibold tabular-nums text-slate-900">{cfg.main.isMoney ? money(mainTotal) : mainTotal} <span className="font-normal text-slate-500">total</span></span>}>
          <MonthlyBars data={cfg.main.data} series={cfg.main.series} isMoney={cfg.main.isMoney} height={280} />
        </Panel>
        <Panel title={cfg.second.title}>
          <MonthlyBars data={cfg.second.data} series={cfg.second.series} height={280} />
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {cfg.mixes.map((m) => (
          <Panel key={m.title} title={m.title}>
            {m.rows?.some((r) => Number(r.value) > 0) ? <StatusMix rows={m.rows} order={m.order.filter((k) => m.rows.some((r) => r.name === k))} /> : <EmptyBlock compact title="Nothing yet" message="This fills in as activity happens." />}
          </Panel>
        ))}
      </div>

      <div className={`mt-6 grid gap-6 ${cfg.ranks.length + (cfg.ratings ? 1 : 0) >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
        {cfg.ranks.map((r) => (
          <Panel key={r.title} title={r.title}><RankedBars rows={r.rows} isMoney={r.isMoney} color={r.color} empty="Nothing in this period." /></Panel>
        ))}
        {cfg.ratings && (
          <Panel title="Average rating by category" description="Across all visible reviews you received.">
            {cfg.ratings.some((r) => Number(r.value) > 0) ? <RatingBars items={cfg.ratings} /> : <EmptyBlock compact title="No reviews yet" message="Ratings appear after completed contracts are reviewed." />}
          </Panel>
        )}
      </div>

      <Panel className="mt-6" bodyClass="p-0" title={`Transactions in period (${data.rowCount})`}
        description={data.rowCount > data.rows.length ? `Showing the latest ${data.rows.length}. Export CSV for all ${data.rowCount}.` : 'Click a column to sort.'}
        action={<Percent className="h-4 w-4 text-slate-300" />}>
        <DataTable columns={columns} rows={rows} rowKey="receipt_number" sort={sort} onSort={setSort}
          empty={<EmptyBlock icon={Receipt} title="No transactions in this period" message="Pick a longer period or check back after milestones are funded." />} />
      </Panel>
    </div>
  );
}
