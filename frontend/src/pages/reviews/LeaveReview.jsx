import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircle2, Star } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { contractService } from '../../services/contractService.js';
import { reviewService } from '../../services/reviewService.js';
import { errorMessage } from '../../services/api.js';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import { Stars } from '../../components/ui/StarRating.jsx';
import { AppHeader, DefinitionList, EmptyBlock, ErrorBlock, Panel } from '../../components/app/Blocks.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import { date, money } from '../../utils/format.js';

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

const catsFor = (reviewingFreelancer) => [
  ['quality', reviewingFreelancer ? 'Quality of work' : 'Clarity of requirements', reviewingFreelancer ? 'Did the deliverables meet the brief and your standards?' : 'Was the brief clear, complete and stable?'],
  ['communication', 'Communication', 'Responsive, clear and proactive about questions and blockers?'],
  ['timeliness', 'Timeliness', reviewingFreelancer ? 'Were milestones delivered on or before their due dates?' : 'Were milestones funded and reviewed promptly?'],
  ['professionalism', 'Professionalism', 'Respectful, reliable and easy to work with?'],
];

function StarRow({ id, label, help, value, onChange }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0" id={`${id}-label`}>
        <p className="text-sm font-medium text-slate-900">{label}</p>
        <p className="text-xs text-slate-500">{help}</p>
      </div>
      <div className="flex items-center gap-3">
        <div role="radiogroup" aria-labelledby={`${id}-label`} className="flex" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} star${i > 1 ? 's' : ''} – ${WORDS[i]}`}
              onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(0)} onClick={() => onChange(i)}
              className="rounded p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
              <Star className={`h-7 w-7 transition ${i <= shown ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
            </button>
          ))}
        </div>
        <span className="w-20 text-xs font-medium text-slate-600">{WORDS[shown] || 'Not rated'}</span>
      </div>
    </div>
  );
}

export default function LeaveReview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: c, loading, error, reload } = useFetch(() => contractService.get(id), [id]);
  const [form, setForm] = useState({ quality: 0, communication: 0, timeliness: 0, professionalism: 0, comment: '' });
  const [saving, setSaving] = useState(false);

  if (loading && !c) return <PageSkeleton kpis={0} />;
  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;

  const isClient = c.viewer.isClient;
  const other = isClient ? c.freelancer : c.client;
  const cats = catsFor(isClient);
  const rated = cats.filter(([k]) => form[k]).length;
  const overall = rated ? cats.reduce((s, [k]) => s + form[k], 0) / rated : 0;
  const mine = c.reviews?.find((r) => r.reviewer_id !== other.id);
  const theirs = c.reviews?.find((r) => r.reviewer_id === other.id);
  const released = c.milestones?.filter((m) => m.status === 'released').length || 0;

  const submit = async (e) => {
    e.preventDefault();
    if (rated < 4) return toast.error('Rate all four categories before submitting');
    setSaving(true);
    try {
      await reviewService.create({ contractId: c.id, quality: form.quality, communication: form.communication, timeliness: form.timeliness, professionalism: form.professionalism, comment: form.comment.trim() || undefined });
      toast.success(`Review submitted for ${other.full_name}`);
      navigate(`/contracts/${c.id}`);
    } catch (err) { toast.error(errorMessage(err)); } finally { setSaving(false); }
  };

  const summary = (
    <Panel title="Contract">
      <div className="mb-4 flex items-center gap-3">
        <Avatar src={other.avatar_url} name={other.full_name} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900">{other.full_name}</p>
          <p className="truncate text-sm text-slate-500">{isClient ? other.title || 'Freelancer' : other.company_name || 'Client'}</p>
        </div>
      </div>
      <DefinitionList cols={1} items={[
        ['Contract', <Link key="c" to={`/contracts/${c.id}`} className="link">{c.contract_number}</Link>],
        ['Agreed amount', money(c.agreed_amount)],
        ['Released', `${money(c.summary?.released)} across ${released} milestone${released === 1 ? '' : 's'}`],
        ['Completed', date(c.completed_at)],
      ]} />
    </Panel>
  );

  let body;
  if (mine) {
    body = (
      <Panel title="Your review" action={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}>
        <Stars value={mine.rating_overall} />
        {mine.comment && <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{mine.comment}</p>}
        <p className="mt-3 text-xs text-slate-500">Submitted {date(mine.created_at)}. Reviews can't be edited.</p>
        {theirs && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-sm font-medium text-slate-900">{other.full_name.split(' ')[0]}&apos;s review of you</p>
            <Stars value={theirs.rating_overall} />
            {theirs.comment && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{theirs.comment}</p>}
          </div>
        )}
      </Panel>
    );
  } else if (c.status !== 'completed') {
    body = <div className="card"><EmptyBlock icon={Star} title="Not ready for review" message="You can review the other party once the contract is completed." action={<Button variant="secondary" to={`/contracts/${c.id}`}>Back to contract</Button>} /></div>;
  } else {
    body = (
      <form onSubmit={submit} className="space-y-6" noValidate>
        <Panel title={`How was working with ${other.full_name.split(' ')[0]}?`} description="Rate each area from 1 to 5. Your overall rating is their average." bodyClass="px-5 py-1">
          <div className="divide-y divide-slate-100">
            {cats.map(([k, label, help]) => <StarRow key={k} id={`r-${k}`} label={label} help={help} value={form[k]} onChange={(v) => setForm({ ...form, [k]: v })} />)}
          </div>
        </Panel>
        <Panel title="Written feedback" description="Optional, but specific comments help others most. Reviews are public.">
          <label htmlFor="r-comment" className="sr-only">Written feedback</label>
          <textarea id="r-comment" rows={6} maxLength={2000} className="input" value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })}
            placeholder={isClient ? 'What did they deliver, how did they handle feedback, would you hire them again?' : 'How clear was the brief, how quick were approvals and payments, would you work with them again?'} />
          <p className="mt-1 text-right text-xs text-slate-400">{form.comment.length}/2000</p>
        </Panel>
        <div className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-slate-500">Overall rating</p>
            <div className="flex items-center gap-3">
              <span className="text-3xl font-bold tabular-nums text-slate-900">{rated ? overall.toFixed(2) : '—'}</span>
              <Stars value={overall} showValue={false} />
            </div>
            <p className="text-xs text-slate-500">{rated < 4 ? `${4 - rated} categor${4 - rated === 1 ? 'y' : 'ies'} left to rate` : 'Ready to submit'}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" variant="accent" icon={Star} loading={saving} disabled={rated < 4}>Submit review</Button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <>
      <AppHeader title={mine ? 'Your review' : 'Leave a review'} subtitle={c.title} back={{ to: `/contracts/${c.id}`, label: 'Back to contract' }} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>{body}</div>
        <aside>{summary}</aside>
      </div>
    </>
  );
}
