import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Bell, Menu, MessageSquare, X, ExternalLink, PanelLeftClose, PanelLeftOpen, Briefcase, Code2, ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import api, { unwrap } from '../services/api.js';
import Logo, { LogoMark } from '../components/layout/Logo.jsx';
import UserMenu from '../components/layout/UserMenu.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import { NAV, ROLE_LABEL, ROLE_TAGLINE } from '../components/layout/navConfig.js';
import EmailVerifyBanner from '../components/common/EmailVerifyBanner.jsx';

const COLLAPSE_KEY = 'fh_sidebar_collapsed';
const ROLE_ICON = { client: Briefcase, freelancer: Code2, admin: ShieldCheck };
const ROLE_CHIP = {
  client: 'bg-sky-400/15 text-sky-200 ring-sky-300/25',
  freelancer: 'bg-accent-400/15 text-accent-200 ring-accent-300/25',
  admin: 'bg-amber-400/15 text-amber-200 ring-amber-300/25',
};

const readCollapsed = () => {
  try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
};

/**
 * Per-role sidebar counters: live unread counts from the socket plus action counters from
 * GET /dashboard/badges, refreshed on navigation and whenever a new notification arrives.
 */
function useNavCounts(role) {
  const { unreadMessages, unreadNotifications } = useSocket() || {};
  const { pathname } = useLocation();
  const [server, setServer] = useState({});
  const last = useRef(0);

  const load = useCallback(async (force = false) => {
    if (!force && Date.now() - last.current < 10000) return;
    last.current = Date.now();
    try { setServer(await api.get('/dashboard/badges').then(unwrap)); } catch { /* badges are optional */ }
  }, []);

  useEffect(() => { load(); }, [pathname, load]);
  useEffect(() => { load(true); }, [unreadNotifications, load]);
  useEffect(() => {
    const t = setInterval(() => load(true), 60000);
    return () => clearInterval(t);
  }, [load]);

  return {
    ...server,
    contractActions: role === 'freelancer' ? (server.offers || 0) + (server.revisions || 0) : undefined,
    messages: unreadMessages,
    notifications: unreadNotifications,
  };
}

function Count({ n, tone = 'accent', collapsed }) {
  if (!n) return null;
  const color = tone === 'alert' ? 'bg-rose-500' : 'bg-accent-500';
  if (collapsed) return <span className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${color} ring-2 ring-navy-900`} aria-hidden="true" />;
  return <span className={`num ml-auto min-w-[20px] rounded-full ${color} px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-white`}>{n > 99 ? '99+' : n}</span>;
}

function SidebarNav({ onNavigate, collapsed = false }) {
  const { user } = useAuth();
  const counts = useNavCounts(user.role);
  const groups = NAV[user.role] || [];
  return (
    <nav className={`flex-1 overflow-y-auto overflow-x-hidden py-4 ${collapsed ? 'px-2' : 'px-3'}`} aria-label={`${ROLE_LABEL[user.role] || ''} navigation`}>
      {groups.map((g, gi) => (
        <div key={g.section} className={gi ? 'mt-5' : ''}>
          {collapsed
            ? (gi > 0 && <div className="mx-2 mb-3 border-t border-white/10" aria-hidden="true" />)
            : <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-navy-300">{g.section}</p>}
          <ul className="space-y-0.5" aria-label={g.section}>
            {g.items.map((item) => {
              const n = counts[item.badge];
              const label = n ? `${item.label} (${n} ${item.badgeHint || ''})`.trim() : item.label;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    title={collapsed ? label : undefined}
                    aria-label={collapsed || n ? label : undefined}
                    className={({ isActive }) => `group relative flex items-center rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 ${collapsed ? 'h-10 justify-center' : 'gap-3 px-3 py-2'} ${isActive
                      ? `bg-white/10 text-white ${collapsed ? '' : 'before:absolute before:-left-3 before:top-1.5 before:h-6 before:w-1 before:rounded-r-full before:bg-accent-400'}`
                      : 'text-navy-100 hover:bg-white/5 hover:text-white'}`}
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? 'text-accent-300' : 'opacity-80 group-hover:opacity-100'}`} aria-hidden="true" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                        <Count n={n} tone={item.badgeTone} collapsed={collapsed} />
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function RoleChip({ collapsed }) {
  const { user } = useAuth();
  const Icon = ROLE_ICON[user.role] || Briefcase;
  if (collapsed) {
    return (
      <div className="flex justify-center py-3" title={`${ROLE_LABEL[user.role]} · ${ROLE_TAGLINE[user.role]}`}>
        <span className={`rounded-lg p-1.5 ring-1 ${ROLE_CHIP[user.role]}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
      </div>
    );
  }
  return (
    <div className="px-5 pt-4">
      <div className={`flex items-center gap-2 rounded-lg px-3 py-2 ring-1 ${ROLE_CHIP[user.role]}`}>
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 leading-tight">
          <p className="text-xs font-semibold">{ROLE_LABEL[user.role]}</p>
          <p className="truncate text-[11px] opacity-80">{ROLE_TAGLINE[user.role]}</p>
        </div>
      </div>
    </div>
  );
}

function SidebarFooter({ collapsed }) {
  const { user } = useAuth();
  const profileTo = user.role === 'freelancer' ? `/freelancers/${user.id}` : user.role === 'client' ? '/client/profile' : '/settings';
  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2 border-t border-white/10 py-3">
        <Link to={profileTo} title={`${user.fullName} · ${ROLE_LABEL[user.role]}`} aria-label="Your profile"><Avatar src={user.avatarUrl} name={user.fullName} size="sm" ring={false} /></Link>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 border-t border-white/10 px-4 py-3">
      <Link to={profileTo} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg hover:opacity-90">
        <Avatar src={user.avatarUrl} name={user.fullName} size="sm" ring={false} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{user.fullName}</p>
          <p className="truncate text-xs text-navy-300">{user.email}</p>
        </div>
      </Link>
      <Link to="/" className="rounded-md p-1.5 text-navy-300 hover:bg-white/10 hover:text-white" title="Open public site" aria-label="Open public site"><ExternalLink className="h-4 w-4" /></Link>
    </div>
  );
}

export default function DashboardLayout() {
  const { user } = useAuth();
  const { unreadMessages, unreadNotifications } = useSocket() || {};
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const { pathname } = useLocation();

  useEffect(() => { window.scrollTo(0, 0); setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const toggleCollapsed = () => setCollapsed((c) => {
    try { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1'); } catch { /* ignore */ }
    return !c;
  });

  return (
    <div className="flex min-h-screen bg-paper">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-navy-900 focus:px-3 focus:py-2 focus:text-sm focus:text-white">Skip to content</a>

      {/* Desktop sidebar (collapsible to an icon rail) */}
      <aside className={`fixed inset-y-0 left-0 z-30 hidden flex-col bg-navy-900 transition-[width] duration-200 motion-reduce:transition-none lg:flex ${collapsed ? 'w-[72px]' : 'w-64'}`}>
        <div className={`flex h-16 shrink-0 items-center border-b border-white/10 ${collapsed ? 'justify-center px-2' : 'px-5'}`}>
          {collapsed ? <Link to="/" aria-label="FreelanceHub home"><LogoMark light /></Link> : <Logo light to="/" />}
        </div>
        <RoleChip collapsed={collapsed} />
        <SidebarNav collapsed={collapsed} />
        <button
          type="button"
          onClick={toggleCollapsed}
          className={`mx-3 mb-2 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-navy-300 hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 ${collapsed ? 'justify-center px-0' : ''}`}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <><PanelLeftClose className="h-4 w-4" />Collapse</>}
        </button>
        <SidebarFooter collapsed={collapsed} />
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-navy-950/60 animate-fade-in" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-navy-900 shadow-pop animate-slide-in-left">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
              <Logo light />
              <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1 text-white hover:bg-white/10" aria-label="Close menu"><X className="h-5 w-5" /></button>
            </div>
            <RoleChip />
            <SidebarNav onNavigate={() => setOpen(false)} />
            <SidebarFooter />
          </aside>
        </div>
      )}

      <div className={`flex min-w-0 flex-1 flex-col transition-[padding] duration-200 motion-reduce:transition-none ${collapsed ? 'lg:pl-[72px]' : 'lg:pl-64'}`}>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2">
            <button type="button" className="rounded-lg p-2 text-ink-600 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
            <div className="lg:hidden"><Logo compact /></div>
            <p className="hidden text-sm text-ink-500 sm:block">
              Welcome back, <span className="font-semibold text-ink-800">{user.fullName.split(' ')[0]}</span>
              <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-ink-600">{ROLE_LABEL[user.role]}</span>
            </p>
          </div>
          <div className="flex items-center gap-1">
            {user.role !== 'admin' && (
              <Link to="/messages" className="relative rounded-full p-2 text-ink-500 transition hover:bg-slate-100 hover:text-ink-800" aria-label={`Messages${unreadMessages ? `, ${unreadMessages} unread` : ''}`}>
                <MessageSquare className="h-5 w-5" />
                {unreadMessages > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-accent-500 ring-2 ring-white" />}
              </Link>
            )}
            <Link to="/notifications" className="relative rounded-full p-2 text-ink-500 transition hover:bg-slate-100 hover:text-ink-800" aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ''}`}>
              <Bell className="h-5 w-5" />
              {unreadNotifications > 0 && <span className="num absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] font-bold leading-[18px] text-white ring-2 ring-white">{unreadNotifications > 9 ? '9+' : unreadNotifications}</span>}
            </Link>
            <div className="ml-2"><UserMenu /></div>
          </div>
        </header>
        <EmailVerifyBanner />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8"><Outlet /></main>
      </div>
    </div>
  );
}
