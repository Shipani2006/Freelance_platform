import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ShieldCheck, Eye } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useCatalog from '../../hooks/useCatalog.js';
import { profileService } from '../../services/profileService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input, Select, Textarea } from '../../components/ui/Field.jsx';
import FileInput from '../../components/ui/FileInput.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { ErrorState } from '../../components/ui/EmptyState.jsx';
import SkillPicker from '../../components/common/SkillPicker.jsx';
import AvatarUpload from '../../components/common/AvatarUpload.jsx';
import { date, titleCase } from '../../utils/format.js';

function VerificationCard({ profile, onDone }) {
  const [type, setType] = useState('government_id');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const pending = profile.verifications.find((v) => v.status === 'pending');

  const submit = async () => {
    if (!files.length) return toast.error('Attach a document');
    setLoading(true);
    try {
      await profileService.requestVerification({ documentType: type, notes }, files[0]);
      toast.success('Verification request submitted');
      setFiles([]); setNotes('');
      onDone();
    } catch (err) { toast.error(errorMessage(err)); } finally { setLoading(false); }
  };

  return (
    <Card title="Profile verification">
      {profile.is_verified ? (
        <p className="flex items-center gap-2 text-sm text-accent-700"><ShieldCheck className="h-5 w-5" /> Your profile is verified.</p>
      ) : pending ? (
        <p className="text-sm text-slate-600">Your request submitted on {date(pending.created_at)} is being reviewed by an administrator.</p>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Verified freelancers get a badge and rank higher in search. Upload an ID or certificate for admin review.</p>
          <Select label="Document type" value={type} onChange={(e) => setType(e.target.value)} options={['government_id', 'certificate', 'portfolio', 'other'].map((v) => ({ value: v, label: titleCase(v) }))} />
          <FileInput label="Document" files={files} onChange={setFiles} multiple={false} max={1} accept=".pdf,.jpg,.jpeg,.png" hint="PDF or image, max 10 MB" />
          <Textarea label="Notes (optional)" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <Button onClick={submit} loading={loading} icon={ShieldCheck}>Request verification</Button>
        </div>
      )}
      {profile.verifications.length > 0 && (
        <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs">
          {profile.verifications.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-2"><span>{titleCase(v.document_type)} · {date(v.created_at)}{v.review_notes ? ` · ${v.review_notes}` : ''}</span><StatusBadge status={v.status} /></li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function EditProfile() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const setup = params.get('setup') === '1';
  const { skills } = useCatalog();
  const { data, loading, error, reload } = useFetch(() => profileService.myFreelancer(), []);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) {
      setForm({
        fullName: data.full_name, title: data.title || '', bio: data.bio || '', hourlyRate: data.hourly_rate || '',
        experienceLevel: data.experience_level, yearsExperience: data.years_experience || 0, experienceSummary: data.experience_summary || '',
        availability: data.availability, location: data.location || '', skills: data.skills.map((s) => s.id),
      });
    }
  }, [data]);

  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  if (loading || !form) return <PageLoader />;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.fullName.trim().length < 2) errs.fullName = 'Enter your full name';
    if (form.title.trim().length < 3) errs.title = 'Enter a professional title';
    if (form.bio.trim().length < 20) errs.bio = 'Write at least 20 characters';
    if (!(Number(form.hourlyRate) > 0)) errs.hourlyRate = 'Enter your hourly rate';
    if (!form.skills.length) errs.skills = 'Select at least one skill';
    setErrors(errs);
    if (Object.keys(errs).length) return toast.error('Please fix the highlighted fields');
    setSaving(true);
    try {
      const res = await profileService.updateFreelancer({ ...form, yearsExperience: Number(form.yearsExperience) || 0 });
      setUser(res.user);
      toast.success('Profile saved');
      if (setup) navigate('/freelancer/portfolio?setup=1');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title={setup ? 'Set up your freelancer profile' : 'Edit profile'} subtitle="A complete profile (title, bio, rate and skills) is required to send proposals."
        actions={<Button to={`/freelancers/${user.id}`} variant="secondary" icon={Eye}>View public profile</Button>} />
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-6">
          <Card><AvatarUpload user={user} /></Card>
          <VerificationCard profile={data} onDone={reload} />
        </div>
        <form onSubmit={submit} noValidate>
          <Card>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Full name" value={form.fullName} onChange={set('fullName')} error={errors.fullName} required />
              <Input label="Professional title" value={form.title} onChange={set('title')} error={errors.title} placeholder="e.g. Full-Stack React Developer" required />
            </div>
            <Textarea className="mt-4" label="Biography" rows={5} value={form.bio} onChange={set('bio')} error={errors.bio} required />
            <div className="mt-4"><SkillPicker skills={skills} value={form.skills} onChange={(v) => setForm((f) => ({ ...f, skills: v }))} error={errors.skills} required /></div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Input label="Hourly rate (₹)" type="number" min="1" value={form.hourlyRate} onChange={set('hourlyRate')} error={errors.hourlyRate} required />
              <Select label="Experience level" value={form.experienceLevel} onChange={set('experienceLevel')} options={[{ value: 'entry', label: 'Entry' }, { value: 'intermediate', label: 'Intermediate' }, { value: 'expert', label: 'Expert' }]} />
              <Input label="Years of experience" type="number" min="0" max="60" value={form.yearsExperience} onChange={set('yearsExperience')} />
              <Select label="Availability" value={form.availability} onChange={set('availability')} options={[{ value: 'available', label: 'Available' }, { value: 'busy', label: 'Busy' }, { value: 'unavailable', label: 'Unavailable' }]} />
              <Input className="sm:col-span-2" label="Location" value={form.location} onChange={set('location')} placeholder="City, Country" />
            </div>
            <Textarea className="mt-4" label="Experience" rows={4} value={form.experienceSummary} onChange={set('experienceSummary')} placeholder="Roles, companies, notable projects..." />
            <div className="mt-5 flex justify-end gap-2">
              {setup && <Button variant="ghost" onClick={() => navigate('/freelancer/dashboard')}>Skip for now</Button>}
              <Button type="submit" loading={saving}>{setup ? 'Save & continue' : 'Save profile'}</Button>
            </div>
          </Card>
        </form>
      </div>
    </>
  );
}
