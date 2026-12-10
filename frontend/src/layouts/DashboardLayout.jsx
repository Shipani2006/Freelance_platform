import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Bell, Menu, MessageSquare, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import Logo from '../components/layout/Logo.jsx';
import UserMenu from '../components/layout/UserMenu.jsx';
import { NAV } from '../components/layout/navConfig.js';
import EmailVerifyBanner from '../components/common/EmailVerifyBanner.jsx';

function Count({ n }) {
  if (!n) return null;
  return <span className="ml-auto rounded-full bg-accent-500 px-2 py-0.5 text-[10px] font-semibold text-white">{n > 99 ? '99+' : n}</span>;
}

function SidebarNav({ onNavigate }) {
  const { user } = useAuth();
  const { unreadMessages, unreadNotifications } = useSocket() || {};
  const counts = { messages: unreadMessages, notifications: unreadNotifications };
  return (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
      {(NAV[user.role] || []).map((item) => (item.section ? (
        <p key={item.section} className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-navy-300 first:pt-0">{item.section}</p>
      ) : (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-white/10 text-white' : 'text-navy-100 hover:bg-white/5 hover:text-white'}`}
        >
          <item.icon className="h-4 w-4 shrink-0" />
          {item.label}
          <Count n={counts[item.badge]} />
        </NavLink>
      )))}
    </nav>
  );
}

export default function DashboardLayout() {
  const { user } = useAuth();
  const { unreadMessages, unreadNotifications } = useSocket() || {};
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-navy-900 lg:flex">
        <div className="flex h-16 items-center border-b border-white/10 px-5"><Logo light /></div>
        <SidebarNav />
        <div className="border-t border-white/10 px-5 py-3 text-xs text-navy-300">Signed in as <span className="font-semibold capitalize text-white">{user.role}</span></div>
      </aside>

      {/* Mobile sidebar */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-navy-900">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
              <Logo light />
              <button type="button" onClick={() => setOpen(false)} className="text-white" aria-label="Close menu"><X className="h-5 w-5" /></button>
            </div>
            <SidebarNav onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button type="button" className="rounded-md p-2 text-slate-600 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <div className="hidden text-sm text-slate-500 sm:block">Welcome back, <span className="font-semibold text-slate-800">{user.fullName.split(' ')[0]}</span></div>
          <div className="flex items-center gap-1">
            {user.role !== 'admin' && (
              <Link to="/messages" className="relative rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Messages">
                <MessageSquare className="h-5 w-5" />
                {unreadMessages > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-accent-500 ring-2 ring-white" />}
              </Link>
            )}
            <Link to="/notifications" className="relative rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Notifications">
              <Bell className="h-5 w-5" />
              {unreadNotifications > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] font-bold leading-[18px] text-white">{unreadNotifications > 9 ? '9+' : unreadNotifications}</span>}
            </Link>
            <div className="ml-2"><UserMenu /></div>
          </div>
        </header>
        <EmailVerifyBanner />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8"><Outlet /></main>
      </div>
    </div>
  );
}
