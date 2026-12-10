import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, FileText, ShieldCheck, X } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { adminService } from '../../services/adminService.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import DataTable from '../../components/app/DataTable.jsx';
import Drawer from '../../components/app/Drawer.jsx';
import { AppHeader, DefinitionList, EmptyBlock } from '../../components/app/Blocks.jsx';
import { FilterBar, FilterSelect, SearchBox, StatusTabs } from '../../components/app/Filters.jsx';
import { SectionTitle, runAction, useUrlSort } from '../../components/app/admin/shared.jsx';
import { date, dateTime, timeAgo, titleCase } from '../../utils/format.js';

const DOC_TYPES = ['government_id', 'certificate', 'portfolio', 'other'];
const isImage = (p = '') => /\.(png|jpe?g|webp|gif)$/i.test(p);
const isPdf = (p = '') => /\.pdf$/i.test(p);

function VerificationDrawer({ v, onClose, onDecide }) {
  return (
    <Drawer open onClose={onClose} title={v.full_name} subtitle={`${titleCase(v.document_type)} · submitted ${dateTime(v.created_at)}`} width="max-w-2xl"
      footer={v.status === 'pending' ? (
        <>
          <Button variant="secondary" icon={X} className="text-red-600" onClick={() => onDecide(v, 'reject')}>Reject</Button>
          <Button variant="accent" icon={Check} onClick={() => onDecide(v, 'approve')}>Approve and verify</Button>
        </>
      ) : <Button variant="secondary" onClick={onClose}>Close</Button>}>
      <div className="flex items-center gap-3">
        <Avatar src={v.avatar_url} name={v.full_name} size="lg" />
        <div className="min-w-0">
          <p className="font-semibold">{v.full_name}</p>
          <p className="text-sm text-slate-500">{v.title || 'No title'} · {v.email}</p>
          <div className="mt-1 flex gap-2"><StatusBadge status={v.status} />{v.is_verified ? <Badge tone="green">Already verified</Badge> : null}</div>
        </div>
      </div>

      <SectionTitle>Document</SectionTitle>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
        {isImage(v.document_path) ? (
          <img src={v.document_path} alt={v.document_name} className="max-h-[420px] w-full object-contain" />
        ) : isPdf(v.document_path) ? (
          <iframe src={v.document_path} title={v.document_name} className="h-[420px] w-full bg-white" />
        ) : (
          <div className="flex items-center gap-3 p-6 text-sm text-slate-600"><FileText className="h-8 w-8 text-slate-400" />Preview isn&apos;t available for this file type.</div>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-3 py-2 text-sm">
          <span className="truncate">{v.document_name}</span>
          <a href={v.document_path} target="_blank" rel="noreferrer" className="link inline-flex shrink-0 items-center gap-1">Open <ExternalLink className="h-3.5 w-3.5" /></a>
        </div>
      </div>
      {v.notes && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600"><span className="font-medium text-slate-800">Freelancer&apos;s note: </span>{v.notes}</p>}

      <SectionTitle>Applicant</SectionTitle>
      <DefinitionList items={[
        ['Member since', date(v.user_created_at)],
        ['Completed projects', v.completed_projects ?? 0],
        ['Rating', Number(v.rating_avg) ? Number(v.rating_avg).toFixed(2) : 'No reviews yet'],
        ['Requests submitted', v.request_count],
      ]} />
      <Link to={`/freelancers/${v.user_id}`} className="link mt-3 inline-flex items-center gap-1 text-sm">View public profile <ExternalLink className="h-3.5 w-3.5" /></Link>

      {v.status !== 'pending' && (
        <>
          <SectionTitle>Decision</SectionTitle>
          <DefinitionList items={[['Reviewed by', v.reviewer_name], ['Reviewed', dateTime(v.reviewed_at)], ['Notes', v.review_notes || '—']]} />
        </>
      )}
    </Drawer>
  );
}

export default function AdminVerifications() {
  const confirm = useConfirm();
  const [params, setParams] = useQueryParams({ status: 'pending' });
  const [sort, onSort] = useUrlSort(params, setParams, { key: 'created', dir: params.status === 'pending' ? 'asc' : 'desc' });
  const [viewing, setViewing] = useState(null);
  const { data, meta, loading, error, reload } = useFetch(() => adminService.verifications({ ...params, limit: 15 }), [JSON.stringify(params)]);
  const counts = meta?.counts || {};

  const decide = async (v, decision) => {
    const approve = decision === 'approve';
    const notes = await confirm({
      title: `${approve ? 'Approve' : 'Reject'} ${v.full_name}'s request?`,
      message: approve ? 'The verified badge appears on their profile and in search right away.' : 'The freelancer is notified by email with your reason and can submit a new document.',
      danger: !approve, confirmLabel: approve ? 'Approve' : 'Reject',
      input: { label: approve ? 'Internal note (optional)' : 'Reason sent to the freelancer', required: !approve },
    });
    if (notes === false) return;
    if (await runAction(() => adminService.reviewVerification(v.id, decision, notes || undefined), approve ? 'Freelancer verified' : 'Request rejected')) {
      setViewing(null);
      reload();
    }
  };

  const columns = [
    {
      key: 'name', header: 'Freelancer', sortable: true,
      render: (v) => (
        <div className="flex items-center gap-3">
          <Avatar src={v.avatar_url} name={v.full_name} size="sm" />
          <div className="min-w-0"><p className="font-medium text-slate-900">{v.full_name}</p><p className="max-w-[220px] truncate text-xs text-slate-500">{v.title || v.email}</p></div>
        </div>
      ),
    },
    { key: 'type', header: 'Document', sortable: true, render: (v) => <span className="inline-flex items-center gap-1.5"><FileText className="h-4 w-4 text-slate-400" />{titleCase(v.document_type)}</span> },
    { key: 'created', header: 'Submitted', sortable: true, hideBelow: 'sm', render: (v) => <span title={dateTime(v.created_at)}>{timeAgo(v.created_at)}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (v) => <StatusBadge status={v.status} /> },
    { key: 'reviewed', header: 'Reviewed', sortable: true, hideBelow: 'md', render: (v) => (v.reviewed_at ? <span className="text-xs">{date(v.reviewed_at)}<br /><span className="text-slate-400">{v.reviewer_name}</span></span> : '—') },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'right',
      render: (v) => (v.status === 'pending' ? (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="accent" onClick={() => decide(v, 'approve')}>Approve</Button>
          <Button size="sm" variant="ghost" className="text-red-600" onClick={() => decide(v, 'reject')}>Reject</Button>
        </div>
      ) : <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setViewing(v); }}>View</Button>),
    },
  ];

  return (
    <>
      <AppHeader title="Verification requests" subtitle={counts.pending ? `${counts.pending} waiting for review — oldest first.` : 'Check uploaded documents and grant the verified badge.'} />
      <StatusTabs className="mb-4" value={params.status} onChange={(status) => setParams({ status, sort: '', dir: '' })}
        tabs={['pending', 'approved', 'rejected', 'all'].map((s) => ({ value: s, label: titleCase(s), count: s === 'all' ? counts.all || 0 : counts[s] || 0 }))} />
      <div className="card overflow-hidden">
        <FilterBar>
          <SearchBox value={params.q || ''} onChange={(q) => setParams({ q })} placeholder="Search freelancer" />
          <FilterSelect label="Document type" value={params.type || ''} onChange={(type) => setParams({ type })} className="w-48"
            options={[{ value: '', label: 'All document types' }, ...DOC_TYPES.map((t) => ({ value: t, label: titleCase(t) }))]} />
        </FilterBar>
        <DataTable
          columns={columns} rows={data} loading={loading} error={error} onRetry={reload}
          sort={sort} onSort={onSort} onRowClick={setViewing}
          empty={<EmptyBlock icon={ShieldCheck} title={params.status === 'pending' ? 'Queue is clear' : 'No requests'} message={params.status === 'pending' ? 'New verification requests from freelancers will appear here.' : 'Nothing matches these filters.'} />}
        />
        <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
      </div>
      {viewing && <VerificationDrawer v={viewing} onClose={() => setViewing(null)} onDecide={decide} />}
    </>
  );
}
