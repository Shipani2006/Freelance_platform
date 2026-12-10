import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Briefcase, UserRound, Mail, User, Check } from 'lucide-react';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';
import { errorMessage, fieldErrors } from '../../services/api.js';
import Button from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { PasswordInput } from './Login.jsx';

export function validatePassword(p) {
  if (p.length < 8) return 'At least 8 characters';
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Use letters and numbers';
  return '';
}

/** 0-4 strength score used for the meter. */
function strength(p) {
  let s = 0;
  if (p.length >= 8) s += 1;
  if (/[A-Za-z]/.test(p) && /\d/.test(p)) s += 1;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s += 1;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) s += 1;
  return s;
}

export function PasswordMeter({ value }) {
  if (!value) return null;
  const s = strength(value);
  const labels = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];
  const colors = ['bg-red-500', 'bg-red-500', 'bg-amber-500', 'bg-accent-500', 'bg-accent-600'];
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < s ? colors[s] : 'bg-slate-200'}`} />)}
      </div>
      <p className="mt-1 text-xs text-ink-500">Password strength: <span className="font-semibold text-ink-700">{labels[s]}</span></p>
    </div>
  );
}

const ROLES = [
  { value: 'client', icon: Briefcase, title: 'I want to hire', text: 'Post jobs and pay per milestone' },
  { value: 'freelancer', icon: UserRound, title: 'I want to work', text: 'Find projects and get paid' },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '', role: params.get('role') === 'freelancer' ? 'freelancer' : 'client' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  useEffect(() => { document.title = 'Create an account - FreelanceHub'; }, []);

  const validate = () => {
    const e = {};
    if (form.fullName.trim().length < 2) e.fullName = 'Enter your full name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid email';
    const pw = validatePassword(form.password);
    if (pw) e.password = pw;
    if (form.confirmPassword !== form.password) e.confirmPassword = 'Passwords do not match';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const result = await register({ ...form, fullName: form.fullName.trim(), email: form.email.trim() });
      if (result?.requiresVerification) {
        toast.success('Account created. Check your email to verify your account.');
        navigate('/login');
      } else {
        toast.success('Account created. Let’s set up your profile.');
        navigate(homeFor(result), { replace: true });
      }
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <h1 className="text-display-sm font-bold sm:text-display-md">Create your account</h1>
      <p className="mt-2 text-sm text-ink-500">Already have an account? <Link to="/login" className="link">Log in</Link></p>
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <fieldset>
          <legend className="label">How will you use FreelanceHub?</legend>
          <div className="grid grid-cols-2 gap-3" role="radiogroup">
            {ROLES.map(({ value, icon: Icon, title, text }) => {
              const active = form.role === value;
              return (
                <button key={value} type="button" role="radio" aria-checked={active} onClick={() => setForm((f) => ({ ...f, role: value }))}
                  className={`relative flex flex-col items-start gap-1 rounded-xl border-2 p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2 ${active ? 'border-navy-800 bg-navy-50' : 'border-line bg-white hover:border-slate-300'}`}>
                  {active && <span className="absolute right-3 top-3 rounded-full bg-navy-800 p-0.5 text-white"><Check className="h-3 w-3" aria-hidden="true" /></span>}
                  <Icon className={`h-5 w-5 ${active ? 'text-navy-800' : 'text-ink-400'}`} aria-hidden="true" />
                  <span className="mt-1 text-sm font-semibold text-ink-900">{title}</span>
                  <span className="text-xs text-ink-500">{text}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <Input label="Full name" icon={User} value={form.fullName} onChange={set('fullName')} error={errors.fullName} autoComplete="name" required />
        <Input label="Email" type="email" icon={Mail} value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" required />
        <div>
          <PasswordInput value={form.password} onChange={set('password')} error={errors.password} hint={!form.password ? 'At least 8 characters with letters and numbers' : undefined} autoComplete="new-password" />
          <PasswordMeter value={form.password} />
        </div>
        <PasswordInput label="Confirm password" value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} autoComplete="new-password" />
        <Button type="submit" variant="accent" full size="lg" loading={loading}>{form.role === 'client' ? 'Create client account' : 'Create freelancer account'}</Button>
        <p className="text-center text-xs text-ink-500">Creating an account is free. You can switch between browsing jobs and talent any time.</p>
      </form>
    </>
  );
}
