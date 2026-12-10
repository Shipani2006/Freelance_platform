import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LayoutDashboard, LogOut, Settings, User } from 'lucide-react';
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
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', onKey); };
  }, []);

  if (!user) return null;
  const profile = user.role === 'client' ? '/client/profile' : user.role === 'freelancer' ? `/freelancers/${user.id}` : '/admin';
  const item = 'flex w-full items-center gap-2.5 px-4 py-2 text-sm text-ink-700 hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none';

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-1 rounded-full p-0.5 pr-1.5 transition hover:bg-slate-100" aria-label="Account menu" aria-haspopup="menu" aria-expanded={open}>
        <Avatar src={user.avatarUrl} name={user.fullName} size="sm" />
        <ChevronDown className={`h-4 w-4 text-ink-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-pop animate-scale-in" onClick={() => setOpen(false)}>
          <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
            <Avatar src={user.avatarUrl} name={user.fullName} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-900">{user.fullName}</p>
              <p className="truncate text-xs text-ink-500">{user.email}</p>
              <span className="mt-1 inline-block rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-700">{titleCase(user.role)}</span>
            </div>
          </div>
          <div className="py-1">
            <Link role="menuitem" to={homeFor(user)} className={item}><LayoutDashboard className="h-4 w-4 text-ink-400" /> Dashboard</Link>
            {user.role !== 'admin' && <Link role="menuitem" to={profile} className={item}><User className="h-4 w-4 text-ink-400" /> {user.role === 'freelancer' ? 'View public profile' : 'My profile'}</Link>}
            <Link role="menuitem" to="/settings" className={item}><Settings className="h-4 w-4 text-ink-400" /> Settings</Link>
          </div>
          <div className="border-t border-slate-100 py-1">
            <button role="menuitem" type="button" className={`${item} text-red-600`} onClick={async () => { await logout(); navigate('/login'); }}><LogOut className="h-4 w-4" /> Log out</button>
          </div>
        </div>
      )}
    </div>
  );
}
