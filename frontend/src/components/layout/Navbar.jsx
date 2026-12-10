import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Menu, X, Briefcase, Users, Info, Mail, LayoutDashboard, LogIn, UserPlus } from 'lucide-react';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';
import Logo from './Logo.jsx';
import UserMenu from './UserMenu.jsx';
import Button from '../ui/Button.jsx';

const LINKS = [
  { to: '/jobs', label: 'Find work', icon: Briefcase },
  { to: '/freelancers', label: 'Find talent', icon: Users },
  { to: '/about', label: 'How it works', icon: Info },
  { to: '/contact', label: 'Contact', icon: Mail },
];

export default function Navbar() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', onKey); };
  }, [open]);

  const linkCls = ({ isActive }) => `relative rounded-md px-3 py-2 text-sm font-semibold transition-colors ${isActive ? 'text-navy-900 after:absolute after:inset-x-3 after:-bottom-[13px] after:h-0.5 after:rounded-full after:bg-accent-500' : 'text-ink-600 hover:text-navy-900'}`;

  return (
    <header className={`sticky top-0 z-30 border-b bg-white/90 backdrop-blur-md transition-shadow ${scrolled ? 'border-line shadow-card' : 'border-transparent'}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-navy-900 focus:px-3 focus:py-2 focus:text-sm focus:text-white">Skip to content</a>
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {LINKS.map((l) => <NavLink key={l.to} to={l.to} className={linkCls}>{l.label}</NavLink>)}
          </nav>
        </div>
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <Button to={homeFor(user)} variant="secondary" size="sm" icon={LayoutDashboard}>Dashboard</Button>
              <UserMenu />
            </>
          ) : (
            <>
              <Button to="/login" variant="ghost" size="sm">Log in</Button>
              <Button to="/register" variant="primary" size="sm">Sign up free</Button>
            </>
          )}
        </div>
        <button type="button" className="rounded-lg p-2 text-ink-700 hover:bg-slate-100 md:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-nav">
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="fixed inset-x-0 bottom-0 top-16 z-40 md:hidden">
          <div className="absolute inset-0 bg-navy-950/40 animate-fade-in" onClick={() => setOpen(false)} aria-hidden="true" />
          <nav id="mobile-nav" aria-label="Mobile" className="relative max-h-full overflow-y-auto border-t border-line bg-white px-4 pb-6 pt-3 shadow-pop animate-fade-in">
            <ul className="space-y-1">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-3 text-base font-semibold ${isActive ? 'bg-navy-50 text-navy-900' : 'text-ink-700 hover:bg-slate-50'}`}>
                    <l.icon className="h-5 w-5 text-ink-400" aria-hidden="true" />{l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-4 border-t border-line pt-4">
              {user ? (
                <div className="space-y-2">
                  <p className="px-1 text-sm text-ink-500">Signed in as <b className="text-ink-800">{user.fullName}</b></p>
                  <Button to={homeFor(user)} variant="primary" full icon={LayoutDashboard}>Go to dashboard</Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button to="/login" variant="secondary" icon={LogIn}>Log in</Button>
                  <Button to="/register" variant="primary" icon={UserPlus}>Sign up</Button>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
