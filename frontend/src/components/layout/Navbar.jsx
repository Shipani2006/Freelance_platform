import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';
import Logo from './Logo.jsx';
import UserMenu from './UserMenu.jsx';
import Button from '../ui/Button.jsx';

const LINKS = [
  { to: '/jobs', label: 'Find Work' },
  { to: '/freelancers', label: 'Find Talent' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const linkCls = ({ isActive }) => `text-sm font-medium ${isActive ? 'text-navy-800' : 'text-slate-600 hover:text-navy-800'}`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => <NavLink key={l.to} to={l.to} className={linkCls}>{l.label}</NavLink>)}
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <Button to={homeFor(user)} variant="secondary" size="sm">Dashboard</Button>
              <UserMenu />
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-slate-700 hover:text-navy-800">Log in</Link>
              <Button to="/register" variant="accent" size="sm">Sign up</Button>
            </>
          )}
        </div>
        <button type="button" className="rounded-md p-2 text-slate-600 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-slate-200 bg-white md:hidden" onClick={() => setOpen(false)}>
          <div className="container-page flex flex-col gap-3 py-4">
            {LINKS.map((l) => <NavLink key={l.to} to={l.to} className={linkCls}>{l.label}</NavLink>)}
            {user
              ? <Button to={homeFor(user)} variant="primary">Go to dashboard</Button>
              : <div className="flex gap-2"><Button to="/login" variant="secondary" className="flex-1">Log in</Button><Button to="/register" variant="accent" className="flex-1">Sign up</Button></div>}
          </div>
        </div>
      )}
    </header>
  );
}
