import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { MailCheck } from 'lucide-react';
import { authService } from '../../services/authService.js';
import { errorMessage } from '../../services/api.js';
import Button from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email');
    setError('');
    setLoading(true);
    try {
      const res = await authService.forgotPassword(email.trim());
      setSent(res);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="text-center">
        <MailCheck className="mx-auto h-12 w-12 text-accent-500" />
        <h1 className="mt-4 text-2xl font-bold">Check your email</h1>
        <p className="mt-2 text-sm text-slate-500">{sent.message}</p>
        {sent.data?.devResetUrl && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
            Development mode (no SMTP configured): <a className="link break-all" href={sent.data.devResetUrl}>open reset link</a>
          </p>
        )}
        <Link to="/login" className="mt-6 inline-block link">Back to log in</Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-3xl font-bold">Forgot password?</h1>
      <p className="mt-2 text-sm text-slate-500">Enter your account email and we will send you a reset link.</p>
      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} required />
        <Button type="submit" className="w-full" size="lg" loading={loading}>Send reset link</Button>
      </form>
      <p className="mt-6 text-center text-sm"><Link to="/login" className="link">Back to log in</Link></p>
    </>
  );
}
