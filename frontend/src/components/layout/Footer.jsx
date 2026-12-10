import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, FileCheck2 } from 'lucide-react';
import Logo from './Logo.jsx';
import useCatalog from '../../hooks/useCatalog.js';

const COLS = [
  { title: 'For clients', links: [['Find freelancers', '/freelancers'], ['Post a job', '/client/jobs/new'], ['How hiring works', '/about#hiring'], ['Payments and fees', '/about#payments']] },
  { title: 'For freelancers', links: [['Browse jobs', '/jobs'], ['Create a profile', '/register?role=freelancer'], ['Getting paid', '/about#payments'], ['Reviews and ratings', '/about#trust']] },
  { title: 'Company', links: [['About FreelanceHub', '/about'], ['Contact support', '/contact'], ['Log in', '/login'], ['Sign up', '/register']] },
];

export default function Footer() {
  const { categories } = useCatalog();
  return (
    <footer className="relative overflow-hidden bg-navy-950 text-navy-100">
      <div className="bg-grid-dark pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
      <div className="container-page relative grid gap-10 py-14 lg:grid-cols-[1.3fr_repeat(4,1fr)]">
        <div className="max-w-xs">
          <Logo light />
          <p className="mt-4 text-sm leading-6 text-navy-200">A marketplace where every project runs on a written milestone contract, and each payment waits for your approval.</p>
          <ul className="mt-6 space-y-2 text-xs text-navy-200">
            <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-accent-400" aria-hidden="true" />Payments verified on our server</li>
            <li className="flex items-center gap-2"><FileCheck2 className="h-4 w-4 text-accent-400" aria-hidden="true" />Milestone contracts with clear scope</li>
            <li className="flex items-center gap-2"><Lock className="h-4 w-4 text-accent-400" aria-hidden="true" />Encrypted passwords and secure sessions</li>
          </ul>
        </div>
        {COLS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="font-sans text-sm font-semibold text-white">{c.title}</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {c.links.map(([label, to]) => <li key={label}><Link to={to} className="rounded text-navy-200 transition-colors hover:text-white">{label}</Link></li>)}
            </ul>
          </nav>
        ))}
        <nav aria-label="Categories">
          <h2 className="font-sans text-sm font-semibold text-white">Categories</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {categories.slice(0, 6).map((c) => (
              <li key={c.id}><Link to={`/jobs?categoryId=${c.id}`} className="rounded text-navy-200 transition-colors hover:text-white">{c.name}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="relative border-t border-white/10">
        <div className="container-page flex flex-col justify-between gap-2 py-6 text-xs text-navy-300 md:flex-row">
          <p>© {new Date().getFullYear()} FreelanceHub. CS8611 Mini Project, Department of IT, Chennai Institute of Technology.</p>
          <p className="max-w-xl md:text-right">Payments run in test mode. Held funds are tracked in the platform ledger; this is not a regulated escrow service.</p>
        </div>
      </div>
    </footer>
  );
}
