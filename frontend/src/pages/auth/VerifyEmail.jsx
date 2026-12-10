import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { authService } from '../../services/authService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const [state, setState] = useState({ status: 'loading', message: '' });
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    authService.verifyEmail(params.get('token') || '')
      .then(() => { setState({ status: 'ok', message: 'Your email has been verified.' }); if (user) refreshUser(); })
      .catch((err) => setState({ status: 'error', message: errorMessage(err) }));
  }, [params, user, refreshUser]);

  if (state.status === 'loading') return <PageLoader label="Verifying your email..." />;
  const Icon = state.status === 'ok' ? CheckCircle2 : XCircle;
  return (
    <div className="text-center">
      <Icon className={`mx-auto h-12 w-12 ${state.status === 'ok' ? 'text-accent-500' : 'text-red-500'}`} />
      <h1 className="mt-4 text-2xl font-bold">{state.status === 'ok' ? 'Email verified' : 'Verification failed'}</h1>
      <p className="mt-2 text-sm text-slate-500">{state.message}</p>
      <Link to={user ? '/' : '/login'} className="mt-6 inline-block link">{user ? 'Continue' : 'Go to log in'}</Link>
    </div>
  );
}
