import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Wallet, Lock, CheckCircle2, RotateCcw, Receipt, Download, CreditCard, Percent, ArrowDownLeft, ArrowUpRight, ExternalLink, Search,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { contractService, paymentService } from '../../services/contractService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import { AppHeader, DefinitionList, EmptyBlock, ErrorBlock, Kpi, Panel } from '../../components/app/Blocks.jsx';
import { FilterBar, FilterSelect, RANGE_PRESETS, SearchBox, StatusTabs, fromDays } from '../../components/app/Filters.jsx';
import { SkeletonKpis, SkeletonText } from '../../components/app/Skeleton.jsx';
import { SegmentBar } from '../../components/app/Charts.jsx';
import DataTable from '../../components/app/DataTable.jsx';
import Drawer from '../../components/app/Drawer.jsx';
import { MONEY } from '../../components/app/tokens.js';
import { date, dateTime, money, titleCase } from '../../utils/format.js';

const RECEIPTABLE = ['held', 'release_pending', 'released', 'refunded'];
const STATUS_TABS = [['', 'All'], ['held', 'Held'], ['released', 'Released'], ['refunded', 'Refunded'], ['pending', 'Awaiting checkout'], ['failed', 'Failed']];
const TXN_TYPES = ['deposit', 'escrow_hold', 'release', 'platform_fee', 'refund'];

const downloadReceipt = (p) => paymentService.receipt(p).then(() => toast.success('Receipt downloaded')).catch((e) => toast.error(errorMessage(e)));

// ------------------------------------------------------------------ detail drawer
function PaymentDrawer({ paymentId, onClose, role }) {
  const { data: p, loading, error, reload } = useFetch(() => paymentService.get(paymentId), [paymentId], { enabled: Boolean(paymentId) });
  const isFreelancer = role === 'freelancer';
  return (
    <Drawer open={Boolean(paymentId)} onClose={onClose} title={p ? p.receipt_number : 'Payment'} subtitle={p ? `${p.contract_title} · ${p.milestone_title}` : undefined}
      footer={p && (
        <>
          <Button variant="secondary" icon={ExternalLink} to={`/contracts/${p.contract_id}`}>Open contract</Button>
          {RECEIPTABLE.includes(p.status) && <Button icon={Download} onClick={() => downloadReceipt(p)}>Download receipt</Button>}
        </>
      )}>
      {loading && (!p || p.id !== paymentId) ? <SkeletonText lines={8} /> : error ? <ErrorBlock compact message={error} onRetry={reload} /> : p && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <StatusBadge status={p.status} />
            {p.gateway === 'simulated' ? <Badge tone="yellow">Simulated test payment</Badge> : <Badge tone="blue">Razorpay test mode</Badge>}
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Milestone amount</dt><dd className="font-semibold tabular-nums">{money(p.amount)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Platform fee</dt><dd className="tabular-nums">−{money(p.platform_fee)}</dd></div>
              <div className="flex justify-between border-t border-slate-200 pt-2"><dt className="font-medium text-slate-700">{isFreelancer ? 'You receive' : 'Freelancer receives'}</dt><dd className="font-bold tabular-nums text-emerald-700">{money(p.freelancer_amount)}</dd></div>
              {p.refund_amount && <div className="flex justify-between text-rose-700"><dt>Refunded ({p.refund_status})</dt><dd className="tabular-nums">{money(p.refund_amount)}</dd></div>}
            </dl>
          </div>
          {p.failure_reason && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Failed: {p.failure_reason}</p>}
          {p.refund_reason && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Refund reason: {p.refund_reason}</p>}
          <DefinitionList items={[
            ['Contract', <Link key="c" to={`/contracts/${p.contract_id}`} className="text-navy-700 hover:underline">{p.contract_number}</Link>],
            ['Milestone', p.milestone_title],
            ['Client', p.client_name],
            ['Freelancer', p.freelancer_name],
            ['Created', dateTime(p.created_at)],
            ['Paid', p.paid_at ? dateTime(p.paid_at) : '—'],
            ['Released', p.released_at ? dateTime(p.released_at) : '—'],
            ['Refunded', p.refunded_at ? dateTime(p.refunded_at) : '—'],
            ['Order ID', <span key="o" className="break-all font-mono text-xs">{p.gateway_order_id}</span>],
            ['Payment ID', <span key="p" className="break-all font-mono text-xs">{p.gateway_payment_id || '—'}</span>],
          ]} />
          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-900">{role === 'admin' ? 'Ledger entries' : 'Your ledger entries'}</h3>
            {p.ledger.length ? (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {p.ledger.map((t) => (
                  <li key={t.transaction_ref} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800">{titleCase(t.type)}{role === 'admin' && <span className="ml-1 text-xs font-normal text-slate-400">{t.user_id ? `user #${t.user_id}` : 'platform'}</span>}</p>
                      <p className="truncate text-xs text-slate-500">{t.description}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={`font-semibold tabular-nums ${t.direction === 'credit' ? 'text-emerald-700' : 'text-slate-900'}`}>{t.direction === 'credit' ? '+' : '−'}{money(t.amount)}</p>
                      <p className="text-xs text-slate-400">{dateTime(t.created_at)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-500">No ledger entries for this payment yet.</p>}
          </div>
        </div>
      )}
    </Drawer>
  );
}

// ------------------------------------------------------------------ ledger
function Ledger({ role }) {
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');
  const [account, setAccount] = useState('');
  const [exporting, setExporting] = useState(false);
  const { data, meta, loading, error, reload } = useFetch(() => paymentService.transactions({ page, type, account: account || undefined, limit: 15 }), [page, type, account]);
  const exportCsv = async () => {
    setExporting(true);
    try { await paymentService.exportTransactions({ type, account: account || undefined }); toast.success('Ledger exported'); } catch (e) { toast.error(errorMessage(e)); } finally { setExporting(false); }
  };
  const columns = [
    { key: 'transaction_ref', header: 'Reference', render: (t) => <span className="font-mono text-xs">{t.transaction_ref}</span> },
    { key: 'type', header: 'Type', render: (t) => <span className="inline-flex items-center gap-1.5">{t.direction === 'credit' ? <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" /> : <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />}{titleCase(t.type)}</span> },
    { key: 'description', header: 'Description', className: 'max-w-xs truncate', hideBelow: 'md', render: (t) => <>{t.description}{role === 'admin' && <span className="text-xs text-slate-400"> · {t.account_name || 'Platform account'}</span>}</> },
    { key: 'receipt_number', header: 'Receipt', hideBelow: 'lg', render: (t) => <span className="font-mono text-xs text-slate-500">{t.receipt_number || '—'}</span> },
    { key: 'amount', header: 'Amount', align: 'right', render: (t) => <span className={`font-semibold ${t.direction === 'credit' ? 'text-emerald-700' : 'text-slate-900'}`}>{t.direction === 'credit' ? '+' : '−'}{money(t.amount)}</span> },
    { key: 'created_at', header: 'Date', hideBelow: 'sm', render: (t) => dateTime(t.created_at) },
  ];
  return (
    <div className="card overflow-hidden">
      <FilterBar right={<Button size="sm" variant="secondary" icon={Download} loading={exporting} onClick={exportCsv}>Export ledger CSV</Button>}>
        <FilterSelect label="Transaction type" value={type} onChange={(v) => { setType(v); setPage(1); }} options={[{ value: '', label: 'All types' }, ...TXN_TYPES.map((t) => ({ value: t, label: titleCase(t) }))]} />
        {role === 'admin' && <FilterSelect label="Account" value={account} onChange={(v) => { setAccount(v); setPage(1); }} options={[{ value: '', label: 'All accounts' }, { value: 'platform', label: 'Platform account only' }]} />}
      </FilterBar>
      <DataTable columns={columns} rows={data} loading={loading} error={error} onRetry={reload}
        empty={<EmptyBlock icon={Receipt} title="No ledger entries" message={type ? 'No entries of this type yet.' : 'Every money movement is recorded here once a milestone is funded.'} />} />
      <Pagination meta={meta} onChange={setPage} />
    </div>
  );
}

// ------------------------------------------------------------------ page
export default function Payments() {
  const { user } = useAuth();
  const role = user.role;
  const isFreelancer = role === 'freelancer';
  const [params, setParams, clear] = useQueryParams();
  const [openId, setOpenId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const view = params.view || 'payments';
  const filters = { status: params.status, q: params.q, contractId: params.contractId, from: fromDays(params.range), gateway: params.gateway };
  const { data, meta, loading, error, reload } = useFetch(() => paymentService.list({ ...filters, page: params.page, limit: 12 }), [JSON.stringify(params)]);
  const { data: cfg } = useFetch(() => paymentService.config(), []);
  const { data: contracts } = useFetch(() => contractService.list({ limit: 50, sort: 'newest' }), []);
  const s = meta?.summary;
  const counts = meta?.counts || {};
  const filtered = Boolean(params.status || params.q || params.contractId || params.range || params.gateway);

  const exportCsv = async () => {
    setExporting(true);
    try { await paymentService.exportPayments(filters); toast.success('Payments exported'); } catch (e) { toast.error(errorMessage(e)); } finally { setExporting(false); }
  };

  const tiles = !s ? null : isFreelancer ? [
    { label: 'Earned (net)', value: money(s.released_net), icon: Wallet, tone: 'green', hint: 'Released to you after fees' },
    { label: 'Held for you', value: money(s.held_net), icon: Lock, tone: 'violet', hint: `${money(s.held)} gross in escrow` },
    { label: 'Platform fees', value: money(s.fees), icon: Percent, tone: 'slate', hint: `on ${money(s.released_gross)} released` },
    { label: 'Refunded to clients', value: money(s.refunded), icon: RotateCcw, tone: 'rose', hint: `${counts.refunded || 0} payment${counts.refunded === 1 ? '' : 's'}` },
  ] : role === 'admin' ? [
    { label: 'Payment volume', value: money(s.total_paid), icon: Wallet, tone: 'navy', hint: `${counts.all || 0} payment records` },
    { label: 'Held in escrow', value: money(s.held), icon: Lock, tone: 'violet', hint: `${counts.held || 0} milestones funded` },
    { label: 'Platform revenue', value: money(s.fees), icon: Percent, tone: 'green', hint: `from ${money(s.released_gross)} released` },
    { label: 'Refunded', value: money(s.refunded), icon: RotateCcw, tone: 'rose', hint: `${s.failed_count || 0} failed attempts` },
  ] : [
    { label: 'Total funded', value: money(s.total_paid), icon: Wallet, tone: 'navy', hint: 'All verified milestone payments' },
    { label: 'Held in escrow', value: money(s.held), icon: Lock, tone: 'violet', hint: 'Released when you approve work' },
    { label: 'Released', value: money(s.released_gross), icon: CheckCircle2, tone: 'green', hint: `incl. ${money(s.fees)} platform fees` },
    { label: 'Refunded to you', value: money(s.refunded), icon: RotateCcw, tone: 'rose', hint: `${s.failed_count || 0} failed attempts` },
  ];

  const mix = s && [
    { key: 'released', label: isFreelancer ? 'Released to you' : 'Released to freelancers', value: s.released_net, color: MONEY.released.color },
    { key: 'held', label: MONEY.held.label, value: isFreelancer ? s.held_net : s.held, color: MONEY.held.color },
    { key: 'refunded', label: MONEY.refunded.label, value: s.refunded, color: MONEY.refunded.color },
    { key: 'fees', label: MONEY.fees.label, value: s.fees, color: MONEY.fees.color },
  ];

  const other = isFreelancer ? 'client_name' : 'freelancer_name';
  const columns = [
    { key: 'receipt_number', header: 'Receipt', render: (p) => <span className="font-mono text-xs">{p.receipt_number}{p.gateway === 'simulated' && <span className="ml-1 rounded bg-amber-50 px-1 text-[10px] text-amber-700">test</span>}</span> },
    { key: 'contract', header: 'Contract / milestone', className: 'max-w-[240px]', render: (p) => <><span className="block truncate font-medium text-slate-900">{p.contract_title}</span><span className="block truncate text-xs text-slate-500">{p.milestone_title}</span></> },
    ...(role === 'admin'
      ? [{ key: 'people', header: 'Client → Freelancer', hideBelow: 'lg', render: (p) => <span className="text-xs">{p.client_name} → {p.freelancer_name}</span> }]
      : [{ key: other, header: isFreelancer ? 'Client' : 'Freelancer', hideBelow: 'md' }]),
    { key: 'amount', header: 'Amount', align: 'right', render: (p) => <span className="font-semibold">{money(p.amount)}</span> },
    { key: 'net', header: isFreelancer ? 'You receive' : 'Fee', align: 'right', hideBelow: 'sm', render: (p) => (isFreelancer ? money(p.freelancer_amount) : <span className="text-slate-500">{money(p.platform_fee)}</span>) },
    { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
    { key: 'date', header: 'Date', hideBelow: 'md', render: (p) => date(p.released_at || p.refunded_at || p.paid_at || p.created_at) },
    { key: 'pdf', header: <span className="sr-only">Receipt</span>, render: (p) => RECEIPTABLE.includes(p.status) && (
      <button type="button" onClick={(e) => { e.stopPropagation(); downloadReceipt(p); }} className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-700" aria-label={`Download receipt ${p.receipt_number}`} title="Download PDF receipt"><Download className="h-4 w-4" /></button>
    ) },
  ];

  return (
    <>
      <AppHeader
        title={isFreelancer ? 'Earnings' : role === 'admin' ? 'Platform payments' : 'Payments'}
        subtitle="Every milestone payment is verified by the server before funds are marked as held."
        actions={cfg && <Badge tone={cfg.mode === 'razorpay' ? 'blue' : 'yellow'}><CreditCard className="mr-1 h-3 w-3" />{cfg.mode === 'razorpay' ? 'Razorpay test mode' : 'Simulated test gateway'} · {cfg.feePercent}% fee</Badge>}
      />

      {!s ? (loading ? <SkeletonKpis /> : null) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{tiles.map((t) => <Kpi key={t.label} {...t} />)}</div>
      )}
      {mix && mix.some((m) => Number(m.value) > 0) && (
        <Panel className="mt-6" title={isFreelancer ? 'Where your earnings are' : 'Where the money is'} description="Released, held in escrow, refunded and fees, across all payments.">
          <SegmentBar segments={mix} isMoney />
        </Panel>
      )}

      <div className="mb-4 mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1" role="tablist" aria-label="View">
          {[['payments', 'Payments'], ['ledger', 'Ledger']].map(([v, l]) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setParams({ view: v === 'payments' ? '' : v })}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${view === v ? 'bg-navy-800 text-white' : 'text-slate-600 hover:text-slate-900'}`}>{l}</button>
          ))}
        </div>
        {view === 'payments' && <Button variant="secondary" size="sm" icon={Download} loading={exporting} onClick={exportCsv}>Export CSV{filtered ? ' (filtered)' : ''}</Button>}
      </div>

      {view === 'ledger' ? <Ledger role={role} /> : (
        <>
          <StatusTabs className="mb-4" value={params.status || ''} onChange={(v) => setParams({ status: v })}
            tabs={STATUS_TABS.map(([value, label]) => ({ value, label, count: meta ? (value ? counts[value] || 0 : counts.all || 0) : undefined }))} />
          <div className="card overflow-hidden">
            <FilterBar right={filtered && <Button size="sm" variant="ghost" onClick={clear}>Clear filters</Button>}>
              <SearchBox value={params.q || ''} onChange={(v) => setParams({ q: v })} placeholder="Receipt, contract, milestone or name" />
              <FilterSelect label="Date range" value={params.range || ''} onChange={(v) => setParams({ range: v })} options={RANGE_PRESETS} />
              {contracts?.length > 0 && (
                <FilterSelect label="Contract" className="max-w-[220px]" value={params.contractId || ''} onChange={(v) => setParams({ contractId: v })}
                  options={[{ value: '', label: 'All contracts' }, ...contracts.map((c) => ({ value: String(c.id), label: `${c.contract_number} · ${c.title}` }))]} />
              )}
              {role === 'admin' && <FilterSelect label="Gateway" value={params.gateway || ''} onChange={(v) => setParams({ gateway: v })} options={[{ value: '', label: 'All gateways' }, { value: 'razorpay', label: 'Razorpay' }, { value: 'simulated', label: 'Simulated' }]} />}
            </FilterBar>
            <DataTable columns={columns} rows={data} loading={loading} error={error} onRetry={reload} onRowClick={(p) => setOpenId(p.id)}
              empty={filtered
                ? <EmptyBlock icon={Search} title="No payments match these filters" action={<Button size="sm" variant="secondary" onClick={clear}>Clear filters</Button>} />
                : <EmptyBlock icon={Wallet} title="No payments yet" message={isFreelancer ? 'Payments appear when clients fund your milestones.' : role === 'admin' ? 'No milestone has been funded on the platform yet.' : 'Fund a milestone from one of your contracts to make your first payment.'} action={role !== 'admin' && <Button to="/contracts" variant="secondary">Go to contracts</Button>} />} />
            <Pagination meta={meta} onChange={(pg) => setParams({ page: pg }, { keepPage: true })} />
          </div>
          <p className="mt-2 text-xs text-slate-500">Select a row to see the full breakdown and ledger entries.</p>
        </>
      )}

      <PaymentDrawer paymentId={openId} role={role} onClose={() => setOpenId(null)} />
    </>
  );
}
