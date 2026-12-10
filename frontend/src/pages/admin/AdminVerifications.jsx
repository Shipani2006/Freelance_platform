import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ShieldCheck, FileText } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { adminService } from '../../services/adminService.js';
import { errorMessage } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { dateTime, titleCase } from '../../utils/format.js';

export default function AdminVerifications() {
  const confirm = useConfirm();
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch(() => adminService.verifications({ status, page }), [status, page]);

  const decide = async (v, decision) => {
    const notes = await confirm({ title: `${decision === 'approve' ? 'Approve' : 'Reject'} ${v.full_name}'s verification?`, danger: decision === 'reject', confirmLabel: decision === 'approve' ? 'Approve' : 'Reject', input: { label: decision === 'reject' ? 'Reason (sent to the freelancer)' : 'Notes (optional)', required: decision === 'reject' } });
    if (notes === false) return;
    try { await adminService.reviewVerification(v.id, decision, notes || undefined); toast.success(decision === 'approve' ? 'Freelancer verified' : 'Request rejected'); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <>
      <PageHeader title="Verification requests" subtitle="Check uploaded documents and grant the verified badge." />
      <Tabs tabs={['pending', 'approved', 'rejected', 'all'].map((v) => ({ value: v, label: titleCase(v) }))} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      <div className="card overflow-hidden">
        {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? <EmptyState icon={ShieldCheck} title="No requests" /> : (
          <>
            <ul className="divide-y divide-slate-100">
              {data.map((v) => (
                <li key={v.id} className="flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar src={v.avatar_url} name={v.full_name} />
                    <div>
                      <Link to={`/freelancers/${v.user_id}`} className="font-semibold hover:underline">{v.full_name}</Link>
                      <p className="text-xs text-slate-500">{v.title} · {v.email} · {dateTime(v.created_at)}</p>
                      <a href={v.document_path} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm link"><FileText className="h-4 w-4" />{titleCase(v.document_type)}: {v.document_name}</a>
                      {v.notes && <p className="text-xs text-slate-500">“{v.notes}”</p>}
                      {v.review_notes && <p className="text-xs text-slate-500">Review: {v.review_notes} ({v.reviewer_name})</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={v.status} />
                    {v.status === 'pending' && <><Button size="sm" variant="accent" onClick={() => decide(v, 'approve')}>Approve</Button><Button size="sm" variant="ghost" className="text-red-600" onClick={() => decide(v, 'reject')}>Reject</Button></>}
                  </div>
                </li>
              ))}
            </ul>
            <Pagination meta={meta} onChange={setPage} />
          </>
        )}
      </div>
    </>
  );
}
