import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download, FileText, Wallet, TrendingUp, Lock, RotateCcw, Briefcase, Users, CheckCircle2, ShieldAlert, Send, Percent } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { reportService } from '../../services/reviewService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { BarsChart, DonutChart, TrendChart } from '../../components/common/Charts.jsx';
import { dateTime, money, titleCase } from '../../utils/format.js';

const pretty = (rows = []) => rows.map((r) => ({ ...r, name: titleCase(r.name), value: Number(r.value) }));
const MONEY_COLS = ['gross', 'fee', 'net', 'amount'];

export default function Reports() {
  const { user } = useAuth();
  const [months, setMonths] = useState(6);
  const [exporting, setExporting] = useState(null);
  const { data, loading, error, reload } = useFetch(() => reportService.get(months), [months]);

  const doExport = async (format) => {
    setExporting(format);
    try { await reportService.export(months, format); } catch (err) { toast.error(errorMessage(err)); } finally { setExporting(null); }
  };

  if (loading && !data) return <PageLoader />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const s = data.summary;
  const ch = data.charts;
  const cols = data.rows[0] ? Object.keys(data.rows[0]) : [];

  return (
    <>
      <PageHeader title={data.title} subtitle="Live figures from the platform database."
        actions={(
          <div className="flex flex-wrap gap-2">
            <select className="input w-auto" value={months} onChange={(e) => setMonths(Number(e.target.value))} aria-label="Period">
              {[3, 6, 12, 24].map((m) => <option key={m} value={m}>Last {m} months</option>)}
            </select>
            <Button variant="secondary" icon={Download} loading={exporting === 'csv'} onClick={() => doExport('csv')}>CSV</Button>
            <Button variant="secondary" icon={FileText} loading={exporting === 'pdf'} onClick={() => doExport('pdf')}>PDF</Button>
          </div>
        )} />

      <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-4 ${loading ? 'opacity-60' : ''}`}>
        {user.role === 'freelancer' && (
          <>
            <StatCard label="Net earnings" value={money(s.earned)} icon={Wallet} tone="green" hint={`${money(s.fees)} fees`} />
            <StatCard label="Pending (held)" value={money(s.pending)} icon={Lock} tone="purple" />
            <StatCard label="Proposals sent" value={s.proposals} icon={Send} hint={`${s.success_rate}% accepted`} />
            <StatCard label="Projects completed" value={s.completed} icon={CheckCircle2} tone="blue" />
          </>
        )}
        {user.role === 'client' && (
          <>
            <StatCard label="Total spent" value={money(s.spent)} icon={Wallet} />
            <StatCard label="Currently held" value={money(s.held)} icon={Lock} tone="purple" />
            <StatCard label="Refunded" value={money(s.refunded)} icon={RotateCcw} tone="red" />
            <StatCard label="Jobs / hires" value={`${s.jobs} / ${s.hires}`} icon={Briefcase} tone="blue" hint={`${s.proposals} proposals received`} />
          </>
        )}
        {user.role === 'admin' && (
          <>
            <StatCard label="Platform revenue" value={money(s.revenue)} icon={TrendingUp} tone="green" />
            <StatCard label="Payment volume" value={money(s.volume)} icon={Wallet} hint={`${money(s.held)} held now`} />
            <StatCard label="New users" value={s.new_users} icon={Users} tone="blue" hint={`${s.jobs} jobs posted`} />
            <StatCard label="Disputes" value={s.disputes} icon={ShieldAlert} tone="red" hint={`${s.completed} contracts completed`} />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {user.role === 'freelancer' && (
          <>
            <TrendChart title="Monthly earnings (net)" data={ch.earnings} isMoney />
            <BarsChart title="Proposals sent per month" data={ch.proposals} />
            <DonutChart title="Proposals by status" data={pretty(ch.proposalsByStatus)} />
            <BarsChart title="Average rating by category" data={pretty(ch.ratings)} nameKey="name" color="#f59e0b" />
            <BarsChart title="Top clients (earned)" data={pretty(ch.topClients)} nameKey="name" isMoney horizontal />
            <DonutChart title="Contracts by status" data={pretty(ch.contractsByStatus)} />
          </>
        )}
        {user.role === 'client' && (
          <>
            <TrendChart title="Monthly spending" data={ch.spending} isMoney />
            <BarsChart title="Jobs posted per month" data={ch.jobsPosted} />
            <DonutChart title="Spending by category" data={pretty(ch.byCategory)} />
            <BarsChart title="Top freelancers (paid)" data={pretty(ch.topFreelancers)} nameKey="name" isMoney horizontal />
            <DonutChart title="Jobs by status" data={pretty(ch.jobsByStatus)} />
            <DonutChart title="Contracts by status" data={pretty(ch.contractsByStatus)} />
          </>
        )}
        {user.role === 'admin' && (
          <>
            <TrendChart title="Platform revenue (fees)" data={ch.revenue} isMoney />
            <TrendChart title="Payment volume" data={ch.volume} isMoney color="#173761" />
            <BarsChart title="New registrations" data={ch.registrations} />
            <BarsChart title="Jobs posted" data={ch.jobsPosted} color="#16a34a" />
            <DonutChart title="Jobs by category" data={pretty(ch.byCategory)} />
            <DonutChart title="Payments by status" data={pretty(ch.paymentsByStatus)} />
            <BarsChart title="Top freelancers (earned)" data={pretty(ch.topFreelancers)} nameKey="name" isMoney horizontal />
            <BarsChart title="Top clients (spent)" data={pretty(ch.topClients)} nameKey="name" isMoney horizontal />
          </>
        )}
      </div>

      <Card title={`Transactions in period (${data.rowCount})`} className="mt-6" action={data.rowCount > data.rows.length && <span className="text-xs text-slate-500">Showing {data.rows.length}; export for all</span>}>
        {!data.rows.length ? <EmptyState icon={Percent} title="No transactions in this period" /> : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr>{cols.map((c) => <th key={c}>{titleCase(c)}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map((r) => (
                  <tr key={r.receipt_number}>
                    {cols.map((c) => <td key={c} className={c === 'receipt_number' ? 'font-mono text-xs' : ''}>{c === 'status' ? <StatusBadge status={r[c]} /> : c === 'date' ? dateTime(r[c]) : MONEY_COLS.includes(c) ? money(r[c]) : r[c] ?? '—'}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
