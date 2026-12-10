import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import useFetch from '../../hooks/useFetch.js';
import { contractService } from '../../services/contractService.js';
import { reviewService } from '../../services/reviewService.js';
import { errorMessage } from '../../services/api.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import { StarInput } from '../../components/ui/StarRating.jsx';
import { Textarea } from '../../components/ui/Field.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { ErrorState } from '../../components/ui/EmptyState.jsx';

const CATS = [['quality', 'Quality of work'], ['communication', 'Communication'], ['timeliness', 'Timeliness'], ['professionalism', 'Professionalism']];

export default function LeaveReview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: c, loading, error, reload } = useFetch(() => contractService.get(id), [id]);
  const [form, setForm] = useState({ quality: 0, communication: 0, timeliness: 0, professionalism: 0, comment: '' });
  const [saving, setSaving] = useState(false);

  if (loading && !c) return <PageLoader />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const other = c.viewer.isClient ? c.freelancer : c.client;
  const blocked = c.status !== 'completed' ? 'Reviews can be left after the contract is completed.' : c.viewer.hasReviewed ? 'You have already reviewed this contract.' : null;
  const overall = CATS.every(([k]) => form[k]) ? (CATS.reduce((s, [k]) => s + form[k], 0) / 4).toFixed(2) : null;

  const submit = async (e) => {
    e.preventDefault();
    if (!overall) return toast.error('Rate all four categories');
    setSaving(true);
    try {
      await reviewService.create({ contractId: c.id, ...form });
      toast.success('Thank you! Your review was submitted.');
      navigate(`/contracts/${c.id}`);
    } catch (err) { toast.error(errorMessage(err)); } finally { setSaving(false); }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Leave a review" subtitle={c.title} />
      <Card>
        <div className="mb-5 flex items-center gap-3">
          <Avatar src={other.avatar_url} name={other.full_name} />
          <div><p className="font-semibold">{other.full_name}</p><p className="text-sm text-slate-500">{c.viewer.isClient ? 'Freelancer' : 'Client'} · {c.contract_number}</p></div>
        </div>
        {blocked ? <p className="text-sm text-slate-600">{blocked}</p> : (
          <form onSubmit={submit} className="space-y-4">
            {CATS.map(([k, label]) => <StarInput key={k} label={label} value={form[k]} onChange={(v) => setForm({ ...form, [k]: v })} />)}
            <p className="text-sm text-slate-500">Overall rating: <b className="text-slate-900">{overall || '—'}</b> / 5</p>
            <Textarea label="Written feedback" rows={5} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} hint="Be specific and fair - reviews are public." />
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => navigate(-1)}>Cancel</Button><Button type="submit" variant="accent" loading={saving}>Submit review</Button></div>
          </form>
        )}
      </Card>
    </div>
  );
}
