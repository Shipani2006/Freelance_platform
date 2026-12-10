import { useState } from 'react';
import toast from 'react-hot-toast';
import { KeyRound, Mail, User } from 'lucide-react';
import { authService } from '../../services/authService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { validatePassword } from '../auth/Register.jsx';
import { date, titleCase } from '../../utils/format.js';

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' };

export default function Settings() {
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.currentPassword) errs.currentPassword = 'Enter your current password';
    const pw = validatePassword(form.newPassword);
    if (pw) errs.newPassword = pw;
    else if (form.newPassword === form.currentPassword) errs.newPassword = 'Choose a different password';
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

  const resend = async () => {
    setSending(true);
    try { await authService.resendVerification(); toast.success('Verification email sent'); } catch (err) { toast.error(errorMessage(err)); } finally { setSending(false); }
  };

  const profileLink = user.role === 'client' ? '/client/profile' : user.role === 'freelancer' ? '/freelancer/profile/edit' : null;

  return (
    <>
      <PageHeader title="Account settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Account">
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between"><dt className="flex items-center gap-2 text-slate-500"><User className="h-4 w-4" />Name</dt><dd className="font-medium">{user.fullName}</dd></div>
            <div className="flex items-center justify-between"><dt className="flex items-center gap-2 text-slate-500"><Mail className="h-4 w-4" />Email</dt><dd className="font-medium">{user.email}</dd></div>
            <div className="flex items-center justify-between"><dt className="text-slate-500">Role</dt><dd><Badge tone="navy">{titleCase(user.role)}</Badge></dd></div>
            <div className="flex items-center justify-between"><dt className="text-slate-500">Email verified</dt><dd>{user.emailVerified ? <Badge tone="green">Verified</Badge> : <Button size="sm" variant="secondary" loading={sending} onClick={resend}>Resend verification</Button>}</dd></div>
            <div className="flex items-center justify-between"><dt className="text-slate-500">Member since</dt><dd>{date(user.createdAt)}</dd></div>
          </dl>
          {profileLink && <Button to={profileLink} variant="secondary" className="mt-5">Edit profile</Button>}
        </Card>
        <Card title="Change password" action={<KeyRound className="h-4 w-4 text-slate-400" />}>
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Input label="Current password" type="password" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} required />
            <Input label="New password" type="password" autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} error={errors.newPassword} hint="At least 8 characters with letters and numbers" required />
            <Input label="Confirm new password" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} required />
            <Button type="submit" loading={saving}>Update password</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
