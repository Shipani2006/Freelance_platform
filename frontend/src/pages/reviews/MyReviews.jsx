import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { reviewService } from '../../services/reviewService.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import { Stars } from '../../components/ui/StarRating.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { ErrorState } from '../../components/ui/EmptyState.jsx';
import ReviewList from '../../components/common/ReviewList.jsx';

export default function MyReviews() {
  const [type, setType] = useState('received');
  const { data, loading, error, reload } = useFetch(() => reviewService.mine(type), [type]);
  if (loading && !data) return <PageLoader />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const b = data.breakdown;
  const list = type === 'given' ? data.reviews.map((r) => ({ ...r, reviewer_name: `To ${r.reviewee_name}`, reviewer_avatar: r.reviewee_avatar })) : data.reviews;

  return (
    <>
      <PageHeader title="Reviews" subtitle="Feedback from completed contracts." />
      {data.pending.length > 0 && (
        <Card title="Waiting for your review" className="mb-6">
          <ul className="divide-y divide-slate-100">
            {data.pending.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span><Link to={`/contracts/${c.id}`} className="font-medium hover:underline">{c.title}</Link> <span className="text-slate-500">with {c.other_name}</span></span>
                <Button size="sm" variant="accent" icon={Star} to={`/contracts/${c.id}/review`}>Review</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <Card title="Your rating">
          <p className="text-4xl font-bold">{Number(b.overall).toFixed(2)}</p>
          <Stars value={b.overall} count={b.count} />
          <div className="mt-4 space-y-1.5">
            {[5, 4, 3, 2, 1].map((s) => {
              const n = Number(b[`s${s}`] || 0);
              const pct = b.count ? (n / b.count) * 100 : 0;
              return <div key={s} className="flex items-center gap-2 text-xs"><span className="w-3">{s}</span><div className="h-2 flex-1 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-amber-400" style={{ width: `${pct}%` }} /></div><span className="w-6 text-right text-slate-500">{n}</span></div>;
            })}
          </div>
          <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
            {['quality', 'communication', 'timeliness', 'professionalism'].map((k) => <div key={k} className="flex justify-between"><dt className="capitalize text-slate-500">{k}</dt><dd className="font-medium">{Number(b[k]).toFixed(2)}</dd></div>)}
          </dl>
        </Card>
        <div>
          <Tabs tabs={[{ value: 'received', label: 'Received' }, { value: 'given', label: 'Given' }]} value={type} onChange={setType} />
          <Card><ReviewList reviews={list} showBreakdown /></Card>
        </div>
      </div>
    </>
  );
}
