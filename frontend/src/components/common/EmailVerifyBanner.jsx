import { useState } from 'react';
import toast from 'react-hot-toast';
import { MailWarning } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { authService } from '../../services/authService.js';
import { errorMessage } from '../../services/api.js';

export default function EmailVerifyBanner() {
  const { user } = useAuth();
  const [sending, setSending] = useState(false);
  if (!user || user.emailVerified) return null;

  const resend = async () => {
    setSending(true);
    try {
      await authService.resendVerification();
      toast.success('Verification email sent');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 sm:px-6">
      <MailWarning className="h-4 w-4" />
      Please verify your email address ({user.email}).
      <button type="button" className="font-semibold underline disabled:opacity-50" onClick={resend} disabled={sending}>Resend link</button>
    </div>
  );
}
