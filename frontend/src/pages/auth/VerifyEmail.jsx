import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { authService } from '../../services/authService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import Button from '../../components/ui/Button.jsx';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const [state, setState] = useState({ status: 'loading', message: '' });
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    authService.verifyEmail(params.get('token') || '')
      .then(() => { setState({ status: 'ok', message: 'Your email address is confirmed. You will now receive notifications by email.' }); if (user) refreshUser(); })
      .catch((err) => setState({ status: 'error', message: errorMessage(err) }));
  }, [params, user, refreshUser]);

  if (state.status === 'loading') return <PageLoader label="Verifying your email…" />;
  const ok = state.status === 'ok';
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <div className="text-center" role="status">
      <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${ok ? 'bg-accent-50 text-accent-600' : 'bg-red-50 text-red-600'}`}><Icon className="h-7 w-7" aria-hidden="true" /></span>
      <h1 className="mt-5 text-display-sm font-bold">{ok ? 'Email verified' : 'We could not verify your email'}</h1>
      <p className="mt-2 text-sm text-ink-500">{state.message}</p>
      {!ok && <p className="mt-1 text-sm text-ink-500">Log in and use “Resend link” in the banner to get a new verification email.</p>}
      <Button to={user ? homeFor(user) : '/login'} className="mt-8">{user ? 'Continue to dashboard' : 'Go to log in'}</Button>
    </div>
  );
}
