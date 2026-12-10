import { useState } from 'react';
import { Star } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import { Stars } from '../ui/StarRating.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { date } from '../../utils/format.js';

const CATS = [['rating_quality', 'Quality'], ['rating_communication', 'Communication'], ['rating_timeliness', 'Timeliness'], ['rating_professionalism', 'Professionalism']];

/**
 * Review list. Props: reviews, showBreakdown (per-category scores), pageSize (show-more batches, default all), emptyMessage.
 */
export default function ReviewList({ reviews = [], showBreakdown = false, pageSize, emptyMessage = 'Reviews appear after completed contracts.' }) {
  const [shown, setShown] = useState(pageSize || reviews.length);
  if (!reviews.length) return <EmptyState compact icon={Star} title="No reviews yet" message={emptyMessage} />;
  const visible = pageSize ? reviews.slice(0, shown) : reviews;
  return (
    <>
      <ul className="divide-y divide-slate-100">
        {visible.map((r) => (
          <li key={r.id} className="py-5 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar src={r.reviewer_avatar} name={r.reviewer_name} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink-900">{r.reviewer_name}</p>
                  {r.contract_title && <p className="truncate text-xs text-ink-500">{r.contract_title}</p>}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <Stars value={r.rating_overall} size="h-3.5 w-3.5" />
                <p className="mt-0.5 text-xs text-ink-400"><time dateTime={r.created_at}>{date(r.created_at)}</time></p>
              </div>
            </div>
            {r.comment && <p className="mt-3 text-sm leading-6 text-ink-700">{r.comment}</p>}
            {showBreakdown && r.rating_quality && (
              <dl className="mt-3 flex flex-wrap gap-1.5">
                {CATS.map(([k, label]) => (
                  <div key={k} className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-2 py-1 text-xs ring-1 ring-inset ring-slate-100">
                    <dt className="text-ink-500">{label}</dt>
                    <dd className="num font-semibold text-ink-800">{r[k]}</dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ul>
      {pageSize && shown < reviews.length && (
        <button type="button" onClick={() => setShown((n) => n + pageSize)} className="mt-4 w-full rounded-lg border border-line py-2 text-sm font-semibold text-navy-700 hover:bg-slate-50">
          Show more reviews ({reviews.length - shown} more)
        </button>
      )}
    </>
  );
}
