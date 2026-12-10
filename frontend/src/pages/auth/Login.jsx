import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LogIn } from 'lucide-react';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';
import { errorMessage, fieldErrors } from '../../services/api.js';
import Button from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';

const DEMO = [
  ['Client', 'arjun@demo.freelancehub.test'],
  ['Freelancer', 'divya@demo.freelancehub.test'],
  ['Admin', 'admin@demo.freelancehub.test'],
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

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
      toast.success(`Welcome back, ${user.fullName.split(' ')[0]}!`);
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
      <h1 className="text-3xl font-bold">Log in</h1>
      <p className="mt-2 text-sm text-slate-500">New to FreelanceHub? <Link to="/register" className="link">Create an account</Link></p>
      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <Input label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} required />
        <Input label="Password" type="password" autoComplete="current-password" value={form.password} onChange={set('password')} error={errors.password} required />
        <div className="flex justify-end"><Link to="/forgot-password" className="text-sm link">Forgot password?</Link></div>
        <Button type="submit" className="w-full" size="lg" loading={loading} icon={LogIn}>Log in</Button>
      </form>
      <div className="mt-8 rounded-lg border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-500">
        <p className="mb-2 font-semibold text-slate-600">Demo accounts (seed data) · password <code>Password@123</code></p>
        <div className="flex flex-wrap gap-2">
          {DEMO.map(([role, email]) => (
            <button key={role} type="button" className="rounded-md bg-slate-100 px-2 py-1 hover:bg-slate-200" onClick={() => setForm({ email, password: 'Password@123' })}>{role}</button>
          ))}
        </div>
      </div>
    </>
  );
}
