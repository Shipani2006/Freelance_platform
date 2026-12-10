import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';

const COLS = [
  { title: 'For Clients', links: [['Find freelancers', '/freelancers'], ['Post a job', '/client/jobs/new'], ['How it works', '/#how-it-works']] },
  { title: 'For Freelancers', links: [['Find work', '/jobs'], ['Create profile', '/register'], ['Payments & fees', '/about#payments']] },
  { title: 'Company', links: [['About us', '/about'], ['Contact', '/contact'], ['Log in', '/login']] },
];

export default function Footer() {
  return (
    <footer className="bg-navy-900 text-slate-300">
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        <div>
          <Logo light />
          <p className="mt-4 text-sm text-slate-400">A trusted workspace connecting clients with skilled freelancers through milestone contracts and protected payments.</p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <h4 className="text-sm font-semibold text-white">{c.title}</h4>
            <ul className="mt-3 space-y-2 text-sm">
              {c.links.map(([label, to]) => <li key={label}><Link to={to} className="hover:text-white">{label}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col justify-between gap-2 py-5 text-xs text-slate-400 sm:flex-row">
          <p>© {new Date().getFullYear()} FreelanceHub · CS8611 Mini Project, Department of IT, Chennai Institute of Technology</p>
          <p>Payments run in test mode. Escrow-style holding is tracked by the platform ledger, not a regulated escrow service.</p>
        </div>
      </div>
    </footer>
  );
}
