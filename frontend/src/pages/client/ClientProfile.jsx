import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import useFetch from '../../hooks/useFetch.js';
import { profileService } from '../../services/profileService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { ErrorState } from '../../components/ui/EmptyState.jsx';
import AvatarUpload from '../../components/common/AvatarUpload.jsx';

export default function ClientProfile() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const setup = params.get('setup') === '1';
  const { data, loading, error, reload } = useFetch(() => profileService.myClient(), []);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) {
      setForm({
        fullName: data.full_name || '', companyName: data.company_name || '', companyDescription: data.company_description || '',
        industry: data.industry || '', location: data.location || '', phone: data.phone || '', website: data.website || '',
      });
    }
  }, [data]);

  if (loading || !form) return error ? <div className="card"><ErrorState message={error} onRetry={reload} /></div> : <PageLoader />;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.fullName.trim().length < 2) errs.fullName = 'Enter your full name';
    if (form.website && !/^https?:\/\//.test(form.website)) errs.website = 'Start with http:// or https://';
    if (form.phone && !/^[+\d][\d\s-]{6,20}$/.test(form.phone)) errs.phone = 'Enter a valid phone number';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await profileService.updateClient(form);
      await refreshUser();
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
      <PageHeader title={setup ? 'Set up your client profile' : 'Client profile'} subtitle={setup ? 'Tell freelancers about you and your company. You can change this any time.' : 'Freelancers see this information on your job posts.'} />
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[280px_1fr]" noValidate>
        <Card><AvatarUpload user={user} /></Card>
        <Card>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" value={form.fullName} onChange={set('fullName')} error={errors.fullName} required />
            <Input label="Company name" value={form.companyName} onChange={set('companyName')} error={errors.companyName} />
            <Input label="Industry" value={form.industry} onChange={set('industry')} placeholder="e.g. E-commerce" />
            <Input label="Location" value={form.location} onChange={set('location')} placeholder="City, Country" />
            <Input label="Phone" value={form.phone} onChange={set('phone')} error={errors.phone} placeholder="+91 ..." />
            <Input label="Website" value={form.website} onChange={set('website')} error={errors.website} placeholder="https://" />
          </div>
          <Textarea className="mt-4" label="Company description" rows={5} value={form.companyDescription} onChange={set('companyDescription')} />
          <p className="mt-3 text-xs text-slate-500">Email: {data.email} · Phone is only visible to you and administrators.</p>
          <div className="mt-5 flex justify-end gap-2">
            {setup && <Button variant="ghost" onClick={() => navigate('/client/dashboard')}>Skip for now</Button>}
            <Button type="submit" loading={saving}>Save profile</Button>
          </div>
        </Card>
      </form>
    </>
  );
}
