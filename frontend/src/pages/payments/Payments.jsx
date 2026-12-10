import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Wallet, Lock, CheckCircle2, RotateCcw, Receipt, Download, CreditCard } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { paymentService } from '../../services/contractService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import Button from '../../components/ui/Button.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { dateTime, money, titleCase } from '../../utils/format.js';

function Ledger() {
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');
  const { data, meta, loading, error, reload } = useFetch(() => paymentService.transactions({ page, type, limit: 15 }), [page, type]);
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
        <select className="input w-auto" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} aria-label="Transaction type">
          <option value="">All types</option>{['deposit', 'escrow_hold', 'release', 'platform_fee', 'refund'].map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}
        </select>
        <Button size="sm" variant="secondary" icon={Download} onClick={() => paymentService.exportTransactions({ type }).catch((e) => toast.error(errorMessage(e)))}>Export CSV</Button>
      </div>
      {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? <EmptyState icon={Receipt} title="No transactions yet" /> : (
        <>
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Reference</th><th>Type</th><th>Description</th><th className="text-right">Amount</th><th>Date</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((t) => (
                  <tr key={t.id}>
                    <td className="font-mono text-xs">{t.transaction_ref}</td>
                    <td><Badge tone={t.direction === 'credit' ? 'green' : 'yellow'}>{titleCase(t.type)}</Badge></td>
                    <td className="max-w-xs truncate">{t.description}{t.account_name ? <span className="text-xs text-slate-400"> · {t.account_name}</span> : null}</td>
                    <td className={`text-right font-semibold ${t.direction === 'credit' ? 'text-accent-700' : 'text-slate-900'}`}>{t.direction === 'credit' ? '+' : '−'}{money(t.amount)}</td>
                    <td>{dateTime(t.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} onChange={setPage} />
        </>
      )}
    </div>
  );
}

export default function Payments() {
  const { user } = useAuth();
  const [params, setParams] = useQueryParams();
  const [view, setView] = useState('payments');
  const { data, meta, loading, error, reload } = useFetch(() => paymentService.list({ ...params, limit: 10 }), [JSON.stringify(params)]);
  const { data: cfg } = useFetch(() => paymentService.config(), []);
  const s = meta?.summary;
  const isFreelancer = user.role === 'freelancer';

  return (
    <>
      <PageHeader title={isFreelancer ? 'Earnings & payments' : 'Payments'} subtitle="Every milestone payment is verified by the server before funds are marked as held."
        actions={cfg && <Badge tone={cfg.mode === 'razorpay' ? 'blue' : 'yellow'}><CreditCard className="mr-1 h-3 w-3" />{cfg.mode === 'razorpay' ? 'Razorpay test mode' : 'Simulated test gateway'} · fee {cfg.feePercent}%</Badge>} />

      {s && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {isFreelancer ? (
            <>
              <StatCard label="Total earnings (net)" value={money(s.released_net)} icon={Wallet} tone="green" hint={`${money(s.fees)} platform fees`} />
              <StatCard label="Pending (held)" value={money(s.held)} icon={Lock} tone="purple" hint="Released on client approval" />
              <StatCard label="Gross released" value={money(s.released_gross)} icon={CheckCircle2} tone="navy" />
              <StatCard label="Refunded to clients" value={money(s.refunded)} icon={RotateCcw} tone="red" />
            </>
          ) : (
            <>
              <StatCard label={user.role === 'admin' ? 'Total volume' : 'Total paid'} value={money(s.total_paid)} icon={Wallet} />
              <StatCard label="Held (escrow-style)" value={money(s.held)} icon={Lock} tone="purple" />
              <StatCard label="Released" value={money(s.released_gross)} icon={CheckCircle2} tone="green" hint={`${money(s.fees)} fees`} />
              <StatCard label="Refunded" value={money(s.refunded)} icon={RotateCcw} tone="red" hint={`${s.failed_count || 0} failed attempts`} />
            </>
          )}
        </div>
      )}

      <div className="mt-6 flex gap-2">
        <Button variant={view === 'payments' ? 'primary' : 'secondary'} size="sm" onClick={() => setView('payments')}>Payments</Button>
        <Button variant={view === 'ledger' ? 'primary' : 'secondary'} size="sm" onClick={() => setView('ledger')}>Transaction ledger</Button>
      </div>

      <div className="mt-4">
        {view === 'ledger' ? <Ledger /> : (
          <>
            <Tabs tabs={[['', 'All'], ['held', 'Held'], ['released', 'Released'], ['refunded', 'Refunded'], ['pending', 'Pending'], ['failed', 'Failed']].map(([value, label]) => ({ value, label }))} value={params.status || ''} onChange={(v) => setParams({ status: v })} />
            <div className="card overflow-hidden">
              {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
                <EmptyState icon={Wallet} title="No payments" message={isFreelancer ? 'Payments appear when clients fund your milestones.' : 'Fund a milestone from a contract to make a payment.'} action={<Button to="/contracts" variant="secondary">Go to contracts</Button>} />
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="table-base">
                      <thead><tr><th>Receipt</th><th>Contract / milestone</th><th>{isFreelancer ? 'Client' : 'Freelancer'}</th><th className="text-right">Amount</th><th className="text-right">{isFreelancer ? 'You receive' : 'Fee'}</th><th>Status</th><th>Date</th><th /></tr></thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.map((p) => (
                          <tr key={p.id}>
                            <td><span className="font-mono text-xs">{p.receipt_number}</span>{p.gateway === 'simulated' && <span className="ml-1 text-[10px] uppercase text-amber-600">test</span>}</td>
                            <td className="max-w-[220px]"><Link to={`/contracts/${p.contract_id}`} className="block truncate font-medium hover:underline">{p.contract_title}</Link><span className="block truncate text-xs text-slate-500">{p.milestone_title}</span></td>
                            <td>{isFreelancer ? p.client_name : p.freelancer_name}</td>
                            <td className="text-right font-semibold">{money(p.amount)}</td>
                            <td className="text-right">{isFreelancer ? money(p.freelancer_amount) : money(p.platform_fee)}</td>
                            <td><StatusBadge status={p.status} />{p.failure_reason && <p className="max-w-[160px] truncate text-xs text-red-500" title={p.failure_reason}>{p.failure_reason}</p>}</td>
                            <td>{dateTime(p.paid_at || p.created_at)}</td>
                            <td>{['held', 'release_pending', 'released', 'refunded'].includes(p.status) && <Button size="sm" variant="ghost" icon={Download} onClick={() => paymentService.receipt(p).catch((e) => toast.error(errorMessage(e)))}>PDF</Button>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination meta={meta} onChange={(pg) => setParams({ page: pg }, { keepPage: true })} />
                </>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
