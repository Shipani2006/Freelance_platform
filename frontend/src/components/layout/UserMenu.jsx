import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, Settings, User } from 'lucide-react';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';
import Avatar from '../ui/Avatar.jsx';
import { titleCase } from '../../utils/format.js';

export default function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (!user) return null;
  const profile = user.role === 'client' ? '/client/profile' : user.role === 'freelancer' ? `/freelancers/${user.id}` : '/admin';
  const item = 'flex w-full items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50';

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full p-0.5 hover:ring-2 hover:ring-slate-200" aria-label="Account menu">
        <Avatar src={user.avatarUrl} name={user.fullName} size="sm" />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg" onClick={() => setOpen(false)}>
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="truncate text-sm font-semibold">{user.fullName}</p>
            <p className="truncate text-xs text-slate-500">{user.email} · {titleCase(user.role)}</p>
          </div>
          <Link to={homeFor(user)} className={item}><LayoutDashboard className="h-4 w-4" /> Dashboard</Link>
          {user.role !== 'admin' && <Link to={profile} className={item}><User className="h-4 w-4" /> My profile</Link>}
          <Link to="/settings" className={item}><Settings className="h-4 w-4" /> Settings</Link>
          <button type="button" className={`${item} text-red-600`} onClick={async () => { await logout(); navigate('/login'); }}><LogOut className="h-4 w-4" /> Log out</button>
        </div>
      )}
    </div>
  );
}
