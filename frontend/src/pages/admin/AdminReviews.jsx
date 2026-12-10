import { useState } from 'react';
import toast from 'react-hot-toast';
import { Star } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { adminService } from '../../services/adminService.js';
import { errorMessage } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { Stars } from '../../components/ui/StarRating.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { date } from '../../utils/format.js';

export default function AdminReviews() {
  const confirm = useConfirm();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const { data, meta, loading, error, reload } = useFetch(() => adminService.reviews({ page, hidden: filter === 'hidden' ? 'true' : undefined, maxRating: filter === 'low' ? 2 : undefined }), [page, filter]);

  const moderate = async (r) => {
    const hide = !r.is_hidden;
    const reason = await confirm({ title: hide ? 'Hide this review?' : 'Restore this review?', message: 'The reviewee’s rating is recalculated.', danger: hide, confirmLabel: hide ? 'Hide' : 'Restore', input: { label: 'Reason', required: hide } });
    if (reason === false) return;
    try { await adminService.moderateReview(r.id, hide, reason || undefined); toast.success(hide ? 'Review hidden' : 'Review restored'); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <>
      <PageHeader title="Review moderation" subtitle="Hide abusive or fake reviews. Ratings are recalculated automatically." />
      <select className="input mb-4 w-auto" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} aria-label="Filter">
        <option value="">All reviews</option><option value="low">Low ratings (≤ 2)</option><option value="hidden">Hidden</option>
      </select>
      <div className="card overflow-hidden">
        {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? <EmptyState icon={Star} title="No reviews" /> : (
          <>
            <ul className="divide-y divide-slate-100">
              {data.map((r) => (
                <li key={r.id} className="flex flex-col gap-3 p-5 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm"><b>{r.reviewer_name}</b> → <b>{r.reviewee_name}</b> · <span className="text-slate-500">{r.contract_title} · {date(r.created_at)}</span></p>
                    <Stars value={r.rating_overall} size="h-3.5 w-3.5" />
                    {r.comment && <p className="mt-1 text-sm text-slate-600">{r.comment}</p>}
                    {r.is_hidden ? <p className="mt-1 text-xs text-red-600">Hidden by {r.moderator_name}: {r.moderation_reason}</p> : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {r.is_hidden ? <Badge tone="red">Hidden</Badge> : <Badge tone="green">Visible</Badge>}
                    <Button size="sm" variant={r.is_hidden ? 'secondary' : 'ghost'} className={r.is_hidden ? '' : 'text-red-600'} onClick={() => moderate(r)}>{r.is_hidden ? 'Restore' : 'Hide'}</Button>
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
