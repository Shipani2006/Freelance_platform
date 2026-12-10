import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye, EyeOff, LogIn, Mail, Lock } from 'lucide-react';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';
import { errorMessage, fieldErrors } from '../../services/api.js';
import Button from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';

const DEMO = [
  ['Client', 'arjun@demo.freelancehub.test'],
  ['Freelancer', 'divya@demo.freelancehub.test'],
  ['Admin', 'admin@demo.freelancehub.test'],
];

/** Password input with a show/hide toggle. */
export function PasswordInput({ label = 'Password', value, onChange, error, hint, autoComplete = 'current-password', required = true }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input label={label} type={show ? 'text' : 'password'} icon={Lock} autoComplete={autoComplete} value={value} onChange={onChange} error={error} hint={hint} required={required} className="[&_input]:pr-11" />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-[30px] rounded-md p-1.5 text-ink-400 hover:bg-slate-100 hover:text-ink-700" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  useEffect(() => { document.title = 'Log in - FreelanceHub'; }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email';
    if (!form.password) errs.password = 'Password is required';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setLoading(true);
    try {
      const user = await login(form.email.trim(), form.password);
      toast.success(`Welcome back, ${user.fullName.split(' ')[0]}`);
      navigate(location.state?.from || homeFor(user), { replace: true });
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <h1 className="text-display-sm font-bold sm:text-display-md">Log in</h1>
      <p className="mt-2 text-sm text-ink-500">Welcome back. New to FreelanceHub? <Link to="/register" className="link">Create an account</Link></p>
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <Input label="Email" type="email" icon={Mail} autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} required />
        <div>
          <PasswordInput value={form.password} onChange={set('password')} error={errors.password} />
          <div className="mt-2 flex justify-end"><Link to="/forgot-password" className="link text-sm">Forgot password?</Link></div>
        </div>
        <Button type="submit" full size="lg" loading={loading} icon={LogIn}>Log in</Button>
      </form>

      <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
        <p className="text-xs font-semibold text-ink-700">Demo accounts</p>
        <p className="mt-0.5 text-xs text-ink-500">Fills in a seeded account (password <code className="rounded bg-white px-1 py-0.5 text-ink-700">Password@123</code>).</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {DEMO.map(([role, email]) => (
            <button key={role} type="button" onClick={() => { setForm({ email, password: 'Password@123' }); setErrors({}); }}
              className="rounded-lg border border-line bg-white px-2 py-2 text-xs font-semibold text-ink-700 transition hover:border-navy-300 hover:text-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500">
              {role}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
