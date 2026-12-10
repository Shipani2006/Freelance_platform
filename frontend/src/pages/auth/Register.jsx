import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Briefcase, UserRound } from 'lucide-react';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';
import { errorMessage, fieldErrors } from '../../services/api.js';
import Button from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';

export function validatePassword(p) {
  if (p.length < 8) return 'At least 8 characters';
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Use letters and numbers';
  return '';
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '', role: params.get('role') === 'freelancer' ? 'freelancer' : 'client' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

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
        toast.success('Account created! Check your email to verify your account.');
        navigate('/login');
      } else {
        toast.success('Account created! Let’s set up your profile.');
        navigate(homeFor(result), { replace: true });
      }
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const RoleCard = ({ value, icon: Icon, title, text }) => (
    <button type="button" onClick={() => setForm((f) => ({ ...f, role: value }))}
      className={`flex flex-1 flex-col items-start gap-1 rounded-xl border-2 p-4 text-left transition ${form.role === value ? 'border-accent-500 bg-accent-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
      <Icon className={`h-5 w-5 ${form.role === value ? 'text-accent-600' : 'text-slate-400'}`} />
      <span className="text-sm font-semibold">{title}</span>
      <span className="text-xs text-slate-500">{text}</span>
    </button>
  );

  return (
    <>
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="mt-2 text-sm text-slate-500">Already have an account? <Link to="/login" className="link">Log in</Link></p>
      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <div className="flex gap-3">
          <RoleCard value="client" icon={Briefcase} title="I'm a client" text="Hiring for a project" />
          <RoleCard value="freelancer" icon={UserRound} title="I'm a freelancer" text="Looking for work" />
        </div>
        <Input label="Full name" value={form.fullName} onChange={set('fullName')} error={errors.fullName} autoComplete="name" required />
        <Input label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" required />
        <Input label="Password" type="password" value={form.password} onChange={set('password')} error={errors.password} hint="At least 8 characters with letters and numbers" autoComplete="new-password" required />
        <Input label="Confirm password" type="password" value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} autoComplete="new-password" required />
        <Button type="submit" variant="accent" className="w-full" size="lg" loading={loading}>Create account</Button>
      </form>
    </>
  );
}
