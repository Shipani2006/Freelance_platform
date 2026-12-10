import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { KeyRound, Link2Off } from 'lucide-react';
import { authService } from '../../services/authService.js';
import { errorMessage } from '../../services/api.js';
import Button from '../../components/ui/Button.jsx';
import { PasswordMeter, validatePassword } from './Register.jsx';
import { PasswordInput } from './Login.jsx';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  useEffect(() => { document.title = 'Choose a new password - FreelanceHub'; }, []);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    const pw = validatePassword(form.password);
    if (pw) errs.password = pw;
    if (form.confirmPassword !== form.password) errs.confirmPassword = 'Passwords do not match';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    try {
      await authService.resetPassword({ token, ...form });
      toast.success('Password updated. Log in with your new password.');
      navigate('/login');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600"><Link2Off className="h-7 w-7" aria-hidden="true" /></span>
        <h1 className="mt-5 text-display-sm font-bold">This reset link is not valid</h1>
        <p className="mt-2 text-sm text-ink-500">The link is incomplete or has expired. Request a new one to continue.</p>
        <Button to="/forgot-password" className="mt-8">Request a new link</Button>
      </div>
    );
  }

  return (
    <>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-50 text-navy-700"><KeyRound className="h-6 w-6" aria-hidden="true" /></span>
      <h1 className="mt-5 text-display-sm font-bold sm:text-display-md">Choose a new password</h1>
      <p className="mt-2 text-sm text-ink-500">Use at least 8 characters with letters and numbers.</p>
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <div>
          <PasswordInput label="New password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} autoComplete="new-password" />
          <PasswordMeter value={form.password} />
        </div>
        <PasswordInput label="Confirm password" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} error={errors.confirmPassword} autoComplete="new-password" />
        <Button type="submit" full size="lg" loading={loading}>Update password</Button>
      </form>
      <p className="mt-6 text-center text-sm"><Link to="/login" className="link">Back to log in</Link></p>
    </>
  );
}
