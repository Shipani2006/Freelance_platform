import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BadgeCheck, Check, Circle, Eye, MapPin, ShieldCheck, Star } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useCatalog from '../../hooks/useCatalog.js';
import { profileService } from '../../services/profileService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input, Select, Textarea } from '../../components/ui/Field.jsx';
import FileInput from '../../components/ui/FileInput.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { AppHeader, ErrorBlock, Panel, Ring } from '../../components/app/Blocks.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import SkillPicker from '../../components/common/SkillPicker.jsx';
import AvatarUpload from '../../components/common/AvatarUpload.jsx';
import { date, money, titleCase } from '../../utils/format.js';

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
    <Panel title="Profile verification">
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
    </Panel>
  );
}

/** What makes a profile complete, in the order clients notice it. */
function completeness(form, data, user) {
  return [
    { key: 'photo', label: 'Profile photo', ok: Boolean(user.avatarUrl), to: null },
    { key: 'title', label: 'Professional title', ok: form.title.trim().length >= 3 },
    { key: 'bio', label: 'Bio of 150+ characters', ok: form.bio.trim().length >= 150 },
    { key: 'rate', label: 'Hourly rate', ok: Number(form.hourlyRate) > 0 },
    { key: 'skills', label: 'At least 3 skills', ok: form.skills.length >= 3 },
    { key: 'location', label: 'Location', ok: Boolean(form.location.trim()) },
    { key: 'portfolio', label: 'A portfolio project', ok: data.portfolio.length > 0, to: '/freelancer/portfolio' },
    { key: 'education', label: 'Education or a certification', ok: data.education.length + data.certifications.length > 0, to: '/freelancer/portfolio' },
    { key: 'verified', label: 'Verified identity', ok: Boolean(data.is_verified) },
  ];
}

export default function EditProfile() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const setup = params.get('setup') === '1';
  const { skills } = useCatalog();
  const { data, loading, error, reload } = useFetch(() => profileService.myFreelancer(), []);
  const [form, setForm] = useState(null);
  const [initial, setInitial] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data) return;
    const f = {
      fullName: data.full_name, title: data.title || '', bio: data.bio || '', hourlyRate: data.hourly_rate || '',
      experienceLevel: data.experience_level, yearsExperience: data.years_experience || 0, experienceSummary: data.experience_summary || '',
      availability: data.availability, location: data.location || '', skills: data.skills.map((s) => s.id),
    };
    setForm(f); setInitial(f);
  }, [data]);

  const items = useMemo(() => (form && data ? completeness(form, data, user) : []), [form, data, user]);

  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;
  if (loading || !form) return <PageSkeleton kpis={0} />;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const done = items.filter((i) => i.ok).length;
  const pct = Math.round((done / items.length) * 100);
  const chosen = skills.filter((s) => form.skills.includes(s.id));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.fullName.trim().length < 2) errs.fullName = 'Enter your full name';
    if (form.title.trim().length < 3) errs.title = 'Enter a professional title';
    if (form.bio.trim().length < 20) errs.bio = 'Write at least 20 characters';
    if (!(Number(form.hourlyRate) > 0)) errs.hourlyRate = 'Enter your hourly rate';
    if (!form.skills.length) errs.skills = 'Select at least one skill';
    if (Number(form.yearsExperience) < 0 || Number(form.yearsExperience) > 60) errs.yearsExperience = '0 to 60 years';
    setErrors(errs);
    if (Object.keys(errs).length) return toast.error('Some fields need attention');
    setSaving(true);
    try {
      const res = await profileService.updateFreelancer({ ...form, yearsExperience: Number(form.yearsExperience) || 0 });
      if (res?.user) setUser(res.user);
      setInitial(form);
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
      <AppHeader
        title={setup ? 'Set up your freelancer profile' : 'Edit profile'}
        subtitle="Title, bio, rate and skills are required before you can send proposals."
        actions={<Button to={`/freelancers/${user.id}`} variant="secondary" icon={Eye}>View public profile</Button>}
      />
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-6">
          <Panel><AvatarUpload user={user} /></Panel>
          <Panel title="Profile strength">
            <div className="flex items-center gap-4">
              <Ring value={pct} color={pct === 100 ? '#16a34a' : pct >= 60 ? '#2f5a94' : '#d97706'} />
              <p className="text-sm text-slate-600">{pct === 100 ? 'Your profile is complete. Clients see you at your best.' : `${items.length - done} step${items.length - done === 1 ? '' : 's'} left. Complete profiles win more work.`}</p>
            </div>
            <ul className="mt-4 space-y-1.5">
              {items.map((i) => (
                <li key={i.key} className={`flex items-center gap-2 text-sm ${i.ok ? 'text-slate-400 line-through decoration-slate-300' : 'text-slate-700'}`}>
                  {i.ok ? <Check className="h-4 w-4 text-emerald-600" /> : <Circle className="h-4 w-4 text-slate-300" />}
                  {!i.ok && i.to ? <Link to={i.to} className="hover:text-navy-700 hover:underline">{i.label}</Link> : i.label}
                </li>
              ))}
            </ul>
          </Panel>
          <VerificationCard profile={data} onDone={reload} />
        </div>

        <div className="min-w-0 space-y-6">
          <form onSubmit={submit} noValidate>
            <Panel title="About you" action={dirty && <Badge tone="yellow">Unsaved changes</Badge>}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Full name" value={form.fullName} onChange={set('fullName')} error={errors.fullName} required autoComplete="name" />
                <Input label="Professional title" value={form.title} onChange={set('title')} error={errors.title} placeholder="e.g. Full-stack React developer" required maxLength={150} />
              </div>
              <Textarea className="mt-4" label="Bio" rows={6} value={form.bio} onChange={set('bio')} error={errors.bio} required
                placeholder="Who you help, what you deliver, and why clients pick you."
                hint={`${form.bio.trim().length} characters${form.bio.trim().length < 150 ? ' · 150+ reads best' : ''}`} />
              <div className="mt-4"><SkillPicker skills={skills} value={form.skills} onChange={(v) => setForm((f) => ({ ...f, skills: v }))} error={errors.skills} required hint="Clients and job matching use these. Pick your strongest 3–10." /></div>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <Input label="Hourly rate (₹)" type="number" min="1" inputMode="decimal" value={form.hourlyRate} onChange={set('hourlyRate')} error={errors.hourlyRate} required />
                <Select label="Experience level" value={form.experienceLevel} onChange={set('experienceLevel')} options={[{ value: 'entry', label: 'Entry' }, { value: 'intermediate', label: 'Intermediate' }, { value: 'expert', label: 'Expert' }]} />
                <Input label="Years of experience" type="number" min="0" max="60" value={form.yearsExperience} onChange={set('yearsExperience')} error={errors.yearsExperience} />
                <Select label="Availability" value={form.availability} onChange={set('availability')} options={[{ value: 'available', label: 'Available for new work' }, { value: 'busy', label: 'Busy, limited capacity' }, { value: 'unavailable', label: 'Not taking work' }]} />
                <Input className="sm:col-span-2" label="Location" value={form.location} onChange={set('location')} placeholder="City, State" />
              </div>
              <Textarea className="mt-4" label="Work history" rows={4} value={form.experienceSummary} onChange={set('experienceSummary')} placeholder="Roles, companies and notable projects." />
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                {setup && <Button variant="ghost" onClick={() => navigate('/freelancer/dashboard')}>Skip for now</Button>}
                {dirty && !setup && <Button variant="ghost" onClick={() => { setForm(initial); setErrors({}); }}>Discard changes</Button>}
                <Button type="submit" loading={saving} disabled={!dirty && !setup}>{setup ? 'Save and continue' : 'Save profile'}</Button>
              </div>
            </Panel>
          </form>

          <Panel title="Preview" description="How you appear in search results and on proposals.">
            <div className="flex items-start gap-4">
              <Avatar src={user.avatarUrl} name={form.fullName} size="lg" verified={Boolean(data.is_verified)} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-semibold text-slate-900">{form.fullName}{data.is_verified ? <BadgeCheck className="h-4 w-4 text-emerald-600" /> : null}</p>
                <p className="text-sm text-slate-600">{form.title || 'Your professional title'}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{Number(data.rating_avg || 0).toFixed(1)} ({data.rating_count})</span>
                  <span>{data.completed_projects} completed</span>
                  {form.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{form.location}</span>}
                  <span>{titleCase(form.availability)}</span>
                </p>
                <p className="mt-2 line-clamp-3 text-sm text-slate-600">{form.bio || 'Your bio appears here.'}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">{chosen.slice(0, 6).map((s) => <Badge key={s.id} size="sm">{s.name}</Badge>)}{chosen.length > 6 && <span className="text-xs text-slate-400">+{chosen.length - 6}</span>}</div>
                <p className="mt-2 text-sm font-semibold text-slate-900">{Number(form.hourlyRate) > 0 ? `${money(form.hourlyRate)}/hr` : 'Rate not set'}</p>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
