import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Building2, ExternalLink, Globe, MapPin, Star } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { profileService } from '../../services/profileService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import AvatarUpload from '../../components/common/AvatarUpload.jsx';
import { AppHeader, ErrorBlock, Panel, Progress } from '../../components/app/Blocks.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import { date } from '../../utils/format.js';

const FIELDS = [
  ['fullName', 'Your name'], ['companyName', 'Company name'], ['companyDescription', 'About the company'],
  ['industry', 'Industry'], ['location', 'Location'], ['website', 'Website'],
];

export default function ClientProfile() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const setup = params.get('setup') === '1';
  const { data, loading, error, reload } = useFetch(() => profileService.myClient(), []);
  const [form, setForm] = useState(null);
  const [initial, setInitial] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data) return;
    const f = {
      fullName: data.full_name || '', companyName: data.company_name || '', companyDescription: data.company_description || '',
      industry: data.industry || '', location: data.location || '', phone: data.phone || '', website: data.website || '',
    };
    setForm(f); setInitial(f);
  }, [data]);

  const missing = useMemo(() => {
    if (!form) return [];
    const m = FIELDS.filter(([k]) => !String(form[k]).trim()).map(([, l]) => l);
    if (!user.avatarUrl) m.push('Profile photo');
    return m;
  }, [form, user.avatarUrl]);

  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;
  if (loading || !form) return <PageSkeleton kpis={0} />;
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const total = FIELDS.length + 1;
  const pct = Math.round(((total - missing.length) / total) * 100);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.fullName.trim().length < 2) errs.fullName = 'Enter your full name';
    if (form.website && !/^https?:\/\/\S+\.\S+/.test(form.website)) errs.website = 'Use a full address starting with https://';
    if (form.phone && !/^[+\d][\d\s-]{6,20}$/.test(form.phone)) errs.phone = 'Enter a valid phone number';
    if (form.companyDescription.length > 2000) errs.companyDescription = 'Keep it under 2000 characters';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await profileService.updateClient(form);
      await refreshUser();
      setInitial(form);
      toast.success('Profile saved');
      if (setup) navigate('/client/dashboard');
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
        title={setup ? 'Set up your client profile' : 'Client profile'}
        subtitle={setup ? 'Freelancers check who they would work with. A complete profile gets more and better proposals.' : 'Freelancers see this on your job posts and public profile.'}
        actions={<Button to={`/clients/${user.id}`} variant="secondary" icon={ExternalLink}>View public profile</Button>}
      />
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[300px_1fr]" noValidate>
        <div className="space-y-6">
          <Panel><AvatarUpload user={user} /></Panel>
          <Panel title="Profile strength">
            <Progress value={pct} label={pct === 100 ? 'Complete' : `${missing.length} item${missing.length === 1 ? '' : 's'} missing`} tone={pct === 100 ? 'green' : 'amber'} />
            {missing.length > 0 && <ul className="mt-3 space-y-1 text-sm text-slate-600">{missing.map((m) => <li key={m}>· Add {m.toLowerCase()}</li>)}</ul>}
          </Panel>
          <Panel title="Your track record" bodyClass="p-5">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-xs text-slate-500">Rating</dt><dd className="mt-0.5 inline-flex items-center gap-1 font-semibold"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{Number(data.rating_avg || 0).toFixed(1)}<span className="font-normal text-slate-400">({data.rating_count})</span></dd></div>
              <div><dt className="text-xs text-slate-500">Jobs posted</dt><dd className="mt-0.5 font-semibold tabular-nums">{data.jobs_posted ?? '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Hires</dt><dd className="mt-0.5 font-semibold tabular-nums">{data.hires ?? '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Member since</dt><dd className="mt-0.5 font-semibold">{date(data.created_at)}</dd></div>
            </dl>
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <Panel title="Details" description="Your phone number is only visible to you and administrators." action={dirty && <Badge tone="yellow">Unsaved changes</Badge>}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Full name" value={form.fullName} onChange={set('fullName')} error={errors.fullName} required autoComplete="name" />
              <Input label="Company name" value={form.companyName} onChange={set('companyName')} error={errors.companyName} placeholder="Leave empty if you hire as an individual" autoComplete="organization" />
              <Input label="Industry" value={form.industry} onChange={set('industry')} error={errors.industry} placeholder="e.g. E-commerce" />
              <Input label="Location" value={form.location} onChange={set('location')} error={errors.location} placeholder="City, State" />
              <Input label="Phone" value={form.phone} onChange={set('phone')} error={errors.phone} placeholder="+91 98400 00000" autoComplete="tel" />
              <Input label="Website" value={form.website} onChange={set('website')} error={errors.website} placeholder="https://" autoComplete="url" />
            </div>
            <Textarea className="mt-4" label="About the company" rows={5} value={form.companyDescription} onChange={set('companyDescription')} error={errors.companyDescription}
              placeholder="What you do, who your customers are, and the kind of work you usually hire for." hint={`${form.companyDescription.length}/2000`} />
            <p className="mt-3 text-xs text-slate-500">Signed in as {data.email}</p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {setup && <Button variant="ghost" onClick={() => navigate('/client/dashboard')}>Skip for now</Button>}
              {dirty && !setup && <Button variant="ghost" onClick={() => { setForm(initial); setErrors({}); }}>Discard changes</Button>}
              <Button type="submit" loading={saving} disabled={!dirty && !setup}>Save profile</Button>
            </div>
          </Panel>

          <Panel title="Preview" description="How freelancers see you next to your job posts.">
            <div className="flex items-start gap-4">
              <Avatar src={user.avatarUrl} name={form.fullName} size="lg" />
              <div className="min-w-0">
                <p className="font-semibold text-slate-900">{form.fullName || 'Your name'}</p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
                  {form.companyName && <span className="inline-flex items-center gap-1"><Building2 className="h-3.5 w-3.5" />{form.companyName}</span>}
                  {form.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{form.location}</span>}
                  {form.website && <span className="inline-flex items-center gap-1"><Globe className="h-3.5 w-3.5" />{form.website.replace(/^https?:\/\//, '')}</span>}
                </p>
                {form.industry && <Badge className="mt-2" tone="navy">{form.industry}</Badge>}
                <p className="mt-2 line-clamp-4 whitespace-pre-line text-sm text-slate-600">{form.companyDescription || 'No company description yet.'}</p>
                <p className="mt-2 text-xs text-slate-400">{data.jobs_posted ?? 0} jobs posted · {data.hires ?? 0} hires · rated {Number(data.rating_avg || 0).toFixed(1)}</p>
              </div>
            </div>
            <Link to={`/clients/${user.id}`} className="mt-4 inline-block text-sm font-medium text-navy-700 hover:underline">Open the full public profile</Link>
          </Panel>
        </div>
      </form>
    </>
  );
}
