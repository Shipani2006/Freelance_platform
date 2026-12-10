import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Mail, MailCheck, KeyRound } from 'lucide-react';
import { authService } from '../../services/authService.js';
import { errorMessage } from '../../services/api.js';
import Button from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(null);
  useEffect(() => { document.title = 'Reset your password - FreelanceHub'; }, []);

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
      <div className="text-center" role="status">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-50 text-accent-600"><MailCheck className="h-7 w-7" aria-hidden="true" /></span>
        <h1 className="mt-5 text-display-sm font-bold">Check your email</h1>
        <p className="mt-2 text-sm text-ink-500">{sent.message}</p>
        {sent.data?.devResetUrl && (
          <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-xs leading-5 text-amber-900">
            Development mode (no email server configured): <a className="link break-all" href={sent.data.devResetUrl}>open the reset link</a>
          </p>
        )}
        <Button to="/login" variant="secondary" className="mt-8" icon={ArrowLeft}>Back to log in</Button>
      </div>
    );
  }

  return (
    <>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-50 text-navy-700"><KeyRound className="h-6 w-6" aria-hidden="true" /></span>
      <h1 className="mt-5 text-display-sm font-bold sm:text-display-md">Forgot your password?</h1>
      <p className="mt-2 text-sm text-ink-500">Enter the email you signed up with and we will send you a link to choose a new one.</p>
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <Input label="Email" type="email" icon={Mail} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} required />
        <Button type="submit" full size="lg" loading={loading}>Send reset link</Button>
      </form>
      <p className="mt-6 text-center text-sm"><Link to="/login" className="link inline-flex items-center gap-1"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to log in</Link></p>
    </>
  );
}
