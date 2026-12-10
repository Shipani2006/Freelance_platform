import { Star } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import { Stars } from '../ui/StarRating.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { date } from '../../utils/format.js';

export default function ReviewList({ reviews = [], showBreakdown = false }) {
  if (!reviews.length) return <EmptyState icon={Star} title="No reviews yet" message="Reviews appear after completed contracts." />;
  return (
    <ul className="divide-y divide-slate-100">
      {reviews.map((r) => (
        <li key={r.id} className="py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar src={r.reviewer_avatar} name={r.reviewer_name} size="sm" />
              <div>
                <p className="text-sm font-semibold">{r.reviewer_name}</p>
                {r.contract_title && <p className="text-xs text-slate-500">{r.contract_title}</p>}
              </div>
            </div>
            <div className="text-right">
              <Stars value={r.rating_overall} size="h-3.5 w-3.5" />
              <p className="text-xs text-slate-400">{date(r.created_at)}</p>
            </div>
          </div>
          {r.comment && <p className="mt-2 text-sm text-slate-600">{r.comment}</p>}
          {showBreakdown && r.rating_quality && (
            <p className="mt-2 text-xs text-slate-500">Quality {r.rating_quality} · Communication {r.rating_communication} · Timeliness {r.rating_timeliness} · Professionalism {r.rating_professionalism}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
