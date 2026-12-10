import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Bell, Check, Eye, EyeOff, KeyRound, ShieldCheck, UserCircle, X } from 'lucide-react';
import { authService } from '../../services/authService.js';
import { notificationService } from '../../services/notificationService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import AvatarUpload from '../../components/common/AvatarUpload.jsx';
import { AppHeader, DefinitionList, ErrorBlock, Panel } from '../../components/app/Blocks.jsx';
import { StatusTabs } from '../../components/app/Filters.jsx';
import { SkeletonRows } from '../../components/app/Skeleton.jsx';
import { date, dateTime, titleCase } from '../../utils/format.js';
import { CATEGORY_META } from './Notifications.jsx';

const TABS = [
  { value: 'account', label: 'Account' },
  { value: 'password', label: 'Password' },
  { value: 'notifications', label: 'Notifications' },
];

/* ------------------------------------------------------------------ account */
function AccountTab() {
  const { user } = useAuth();
  const [sending, setSending] = useState(false);
  const resend = async () => {
    setSending(true);
    try { await authService.resendVerification(); toast.success('Verification email sent'); } catch (err) { toast.error(errorMessage(err)); } finally { setSending(false); }
  };
  const profileLink = user.role === 'client' ? '/client/profile' : user.role === 'freelancer' ? '/freelancer/profile/edit' : null;
  const publicLink = user.role === 'client' ? `/clients/${user.id}` : user.role === 'freelancer' ? `/freelancers/${user.id}` : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <Panel title="Profile photo"><AvatarUpload user={user} /></Panel>
      <Panel title="Account details" description="Your name and photo appear on proposals, contracts, messages and reviews."
        footer={profileLink && (
          <div className="flex flex-wrap gap-2">
            <Button to={profileLink} variant="secondary" size="sm" icon={UserCircle}>Edit {user.role === 'client' ? 'company' : 'freelancer'} profile</Button>
            {publicLink && <Button to={publicLink} variant="ghost" size="sm">View public profile</Button>}
          </div>
        )}>
        <DefinitionList items={[
          ['Full name', user.fullName],
          ['Email', user.email],
          ['Role', <Badge key="r" tone="navy">{titleCase(user.role)}</Badge>],
          ['Email status', user.emailVerified
            ? <Badge key="v" tone="green" icon={ShieldCheck}>Verified</Badge>
            : <span key="v" className="flex flex-wrap items-center gap-2"><Badge tone="yellow">Not verified</Badge><Button size="sm" variant="secondary" loading={sending} onClick={resend}>Resend link</Button></span>],
          ['Member since', date(user.createdAt)],
          user.lastLoginAt && ['Last sign-in', dateTime(user.lastLoginAt)],
        ]} />
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ password */
const RULES = [
  { test: (p) => p.length >= 8, label: 'At least 8 characters' },
  { test: (p) => /[a-z]/.test(p), label: 'A lowercase letter' },
  { test: (p) => /[A-Z]/.test(p), label: 'An uppercase letter' },
  { test: (p) => /\d/.test(p), label: 'A number' },
];

function strength(p) {
  if (!p) return { score: 0, label: '', color: 'bg-slate-200' };
  let s = RULES.filter((r) => r.test(p)).length;
  if (/[^A-Za-z0-9]/.test(p)) s += 1;
  if (p.length >= 12) s += 1;
  if (s <= 2) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (s <= 4) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (s === 5) return { score: 3, label: 'Good', color: 'bg-emerald-500' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-600' };
}

function PasswordField({ id, label, value, onChange, error, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative">
        <input id={id} type={show ? 'text' : 'password'} className={`input pr-10 ${error ? 'border-rose-400' : ''}`} value={value} onChange={onChange} autoComplete={autoComplete} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined} />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700" aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p id={`${id}-err`} className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' };

function PasswordTab() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const st = strength(form.newPassword);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.currentPassword) errs.currentPassword = 'Enter your current password';
    const failed = RULES.find((r) => !r.test(form.newPassword));
    if (failed) errs.newPassword = `Needs ${failed.label.toLowerCase()}`;
    else if (form.newPassword === form.currentPassword) errs.newPassword = 'Choose a password different from the current one';
    if (form.confirmPassword !== form.newPassword) errs.confirmPassword = 'Passwords do not match';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await authService.changePassword(form);
      toast.success('Password changed');
      setForm(EMPTY);
    } catch (err) { setErrors(fieldErrors(err)); toast.error(errorMessage(err)); } finally { setSaving(false); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Panel title="Change password" description="You stay signed in on this device after changing it.">
        <form onSubmit={submit} className="max-w-md space-y-4" noValidate>
          <PasswordField id="pw-current" label="Current password" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} />
          <div>
            <PasswordField id="pw-new" label="New password" autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} error={errors.newPassword} />
            {form.newPassword && (
              <div className="mt-2" aria-live="polite">
                <div className="flex gap-1" aria-hidden="true">
                  {[1, 2, 3, 4].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= st.score ? st.color : 'bg-slate-200'}`} />)}
                </div>
                <p className="mt-1 text-xs text-slate-500">Strength: <span className="font-semibold text-slate-700">{st.label}</span></p>
              </div>
            )}
          </div>
          <PasswordField id="pw-confirm" label="Confirm new password" autoComplete="new-password" value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} />
          <Button type="submit" icon={KeyRound} loading={saving}>Update password</Button>
        </form>
      </Panel>
      <Panel title="Requirements">
        <ul className="space-y-2 text-sm">
          {RULES.map((r) => {
            const okRule = r.test(form.newPassword);
            return (
              <li key={r.label} className={`flex items-center gap-2 ${okRule ? 'text-emerald-700' : 'text-slate-500'}`}>
                {okRule ? <Check className="h-4 w-4" /> : <X className="h-4 w-4 text-slate-300" />}{r.label}
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs text-slate-500">Longer passphrases and a symbol make it stronger. Never reuse a password from another site.</p>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ notifications */
const PREF_TEXT = {
  messages: 'New chat messages while you are offline.',
  proposals: 'Proposals received, shortlisted, accepted or declined.',
  contracts: 'Contract offers, milestones, submissions, revisions and completion.',
  payments: 'Milestone funding, releases, refunds and failed payments.',
  disputes: 'Disputes raised on your contracts and admin decisions.',
  reviews: 'Reviews left for you after a completed contract.',
  account: 'Verification results, moderation and account status changes.',
};

function Toggle({ checked, onChange, id, label }) {
  return (
    <button id={id} type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus:outline-none focus-visible:ring-4 focus-visible:ring-navy-100 ${checked ? 'bg-navy-700' : 'bg-slate-300'}`}>
      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  );
}

function NotificationsTab() {
  const { data, loading, error, reload } = useFetch(() => notificationService.preferences(), []);
  const [prefs, setPrefs] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (data) setPrefs(data.email); }, [data]);
  const dirty = useMemo(() => prefs && data && Object.keys(prefs).some((k) => prefs[k] !== data.email[k]), [prefs, data]);

  if (loading && !prefs) return <div className="card"><SkeletonRows rows={6} /></div>;
  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;
  if (!prefs) return null;

  const save = async () => {
    setSaving(true);
    try { const r = await notificationService.savePreferences(prefs); setPrefs(r.email); reload(); toast.success('Email preferences saved'); } catch (err) { toast.error(errorMessage(err)); } finally { setSaving(false); }
  };
  const allOn = Object.values(prefs).every(Boolean);

  return (
    <Panel title="Email notifications"
      description="In-app notifications are always on. Choose which ones are also emailed to you. Password resets and email verification are always sent."
      action={<Button size="sm" variant="ghost" onClick={() => setPrefs(Object.fromEntries(Object.keys(prefs).map((k) => [k, !allOn])))}>{allOn ? 'Turn all off' : 'Turn all on'}</Button>}
      bodyClass="p-0"
      footer={(
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500">{dirty ? 'You have unsaved changes.' : 'All changes saved.'}</span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" disabled={!dirty} onClick={() => setPrefs(data.email)}>Discard</Button>
            <Button size="sm" icon={Bell} loading={saving} disabled={!dirty} onClick={save}>Save preferences</Button>
          </div>
        </div>
      )}>
      <ul className="divide-y divide-slate-100">
        {(data.categories || Object.keys(prefs)).map((k) => {
          const m = CATEGORY_META[k];
          return (
            <li key={k} className="flex items-center gap-4 px-5 py-4">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${m.tone}`}><m.icon className="h-4 w-4" /></span>
              <label htmlFor={`pref-${k}`} className="min-w-0 flex-1 cursor-pointer">
                <span className="block text-sm font-medium text-slate-900">{m.label}</span>
                <span className="block text-xs text-slate-500">{PREF_TEXT[k]}</span>
              </label>
              <Toggle id={`pref-${k}`} label={`Email me about ${m.label.toLowerCase()}`} checked={prefs[k]} onChange={(v) => setPrefs({ ...prefs, [k]: v })} />
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

export default function Settings() {
  const [params, setParams] = useQueryParams({ tab: 'account' });
  const tab = TABS.some((t) => t.value === params.tab) ? params.tab : 'account';
  return (
    <>
      <AppHeader title="Settings" subtitle="Manage your account, password and how we contact you." />
      <StatusTabs className="mb-6" tabs={TABS} value={tab} onChange={(v) => setParams({ tab: v === 'account' ? undefined : v })} />
      {tab === 'account' && <AccountTab />}
      {tab === 'password' && <PasswordTab />}
      {tab === 'notifications' && <NotificationsTab />}
    </>
  );
}
