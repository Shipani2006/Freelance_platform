import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth, homeFor } from '../context/AuthContext.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';

const ROLE_NAME = { client: 'client', freelancer: 'freelancer', admin: 'admin' };

/** Redirect to the user's own home, explaining why (once per attempt). */
function WrongRole({ user, roles }) {
  useEffect(() => {
    const who = roles.map((r) => ROLE_NAME[r] || r).join(' or ');
    toast(`That page is only for ${who} accounts — taking you to your dashboard.`, { id: 'wrong-role', icon: '🔒' });
  }, [roles]);
  return <Navigate to={homeFor(user)} replace />;
}

/**
 * Guards nested routes. roles={['client']} restricts by role; other signed-in users are sent to their own
 * home. This is a UX guard only — the API enforces the same roles on every request.
 */
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <WrongRole user={user} roles={roles} />;
  return <Outlet />;
}

/** Sends a signed-in user to the dashboard for their role (used for /dashboard). */
export function RoleHome() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  return <Navigate to={homeFor(user)} replace />;
}

/** Only for logged-out visitors (login/register). */
export function GuestRoute() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  return user ? <Navigate to={homeFor(user)} replace /> : <Outlet />;
}
