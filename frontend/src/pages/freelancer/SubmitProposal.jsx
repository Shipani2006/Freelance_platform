import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Send, AlertCircle } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { jobService, proposalService } from '../../services/jobService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import FileInput from '../../components/ui/FileInput.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { ErrorState } from '../../components/ui/EmptyState.jsx';
import { budgetLabel, money } from '../../utils/format.js';

export default function SubmitProposal() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: job, loading, error, reload } = useFetch(() => jobService.get(id), [id]);
  const [form, setForm] = useState({ coverLetter: '', bidAmount: '', deliveryDays: '', relevantExperience: '', additionalComments: '' });
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  if (loading && !job) return <PageLoader />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const active = job.myProposal && ['submitted', 'viewed', 'shortlisted', 'accepted'].includes(job.myProposal.status);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.coverLetter.trim().length < 50) errs.coverLetter = 'Write at least 50 characters';
    if (!(Number(form.bidAmount) > 0)) errs.bidAmount = 'Enter your bid';
    if (!(Number(form.deliveryDays) >= 1 && Number(form.deliveryDays) <= 365)) errs.deliveryDays = '1-365 days';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await proposalService.submit({ jobId: job.id, ...form }, files);
      toast.success('Proposal submitted!');
      navigate('/freelancer/proposals');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally { setSaving(false); }
  };

  const fee = Number(form.bidAmount) || 0;

  return (
    <>
      <PageHeader title="Submit a proposal" subtitle={<Link to={`/jobs/${job.id}`} className="link">{job.title}</Link>} />
      {!user.profileCompleted && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="h-4 w-4" /> Complete your profile (title, bio, rate, skills) before submitting proposals. <Link to="/freelancer/profile/edit" className="font-semibold underline">Edit profile</Link>
        </div>
      )}
      {active || job.status !== 'open' ? (
        <Card><p className="text-sm">{active ? 'You already have an active proposal for this job.' : 'This job is not accepting proposals.'} <Link to="/freelancer/proposals" className="link">View my proposals</Link></p></Card>
      ) : (
        <form onSubmit={submit} className="grid gap-6 xl:grid-cols-[1fr_320px]" noValidate>
          <Card>
            <div className="space-y-4">
              <Textarea label="Cover letter" rows={8} value={form.coverLetter} onChange={set('coverLetter')} error={errors.coverLetter} hint={`${form.coverLetter.length}/5000 · Explain how you will approach this project`} required />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label={`Bid amount (₹${job.budget_type === 'hourly' ? '/hr' : ''})`} type="number" min="1" value={form.bidAmount} onChange={set('bidAmount')} error={errors.bidAmount} required />
                <Input label="Estimated delivery (days)" type="number" min="1" max="365" value={form.deliveryDays} onChange={set('deliveryDays')} error={errors.deliveryDays} required />
              </div>
              <Textarea label="Relevant experience" rows={4} value={form.relevantExperience} onChange={set('relevantExperience')} />
              <Textarea label="Additional comments" rows={3} value={form.additionalComments} onChange={set('additionalComments')} />
              <FileInput files={files} onChange={setFiles} max={5} />
            </div>
          </Card>
          <div className="space-y-4">
            <Card title="Job summary">
              <p className="text-sm font-semibold text-accent-700">{budgetLabel(job)}</p>
              <p className="mt-2 line-clamp-6 text-sm text-slate-600">{job.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">{job.skills.map((s) => <Badge key={s.id}>{s.name}</Badge>)}</div>
            </Card>
            {fee > 0 && (
              <Card>
                <p className="text-sm text-slate-500">If accepted, payments are released per milestone after client approval, minus the platform service fee.</p>
                <p className="mt-2 text-sm">Your bid: <b>{money(fee)}</b></p>
              </Card>
            )}
            <Button type="submit" variant="accent" size="lg" className="w-full" icon={Send} loading={saving} disabled={!user.profileCompleted}>Submit proposal</Button>
          </div>
        </form>
      )}
    </>
  );
}
