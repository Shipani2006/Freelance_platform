import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft, Star } from 'lucide-react';
import Logo from '../components/layout/Logo.jsx';
import useFetch from '../hooks/useFetch.js';
import { catalogService } from '../services/catalogService.js';
import api, { unwrap } from '../services/api.js';
import Avatar from '../components/ui/Avatar.jsx';
import { ScrollManager } from './PublicLayout.jsx';
import { ActivityTicker, CountUp, FloatingChips } from '../components/motion/FreelanceMotion.jsx';
import { useCycle } from '../hooks/useMotion.js';

const AUTH_CHIPS = [
  { label: 'UI design', className: 'right-10 top-24' },
  { label: 'Node.js', className: 'right-24 top-[46%]' },
  { label: 'Content writing', className: 'right-8 bottom-[30%]' },
];

/** The contract lifecycle, drawn as the same milestone track used across the site. */
const TRACK = [
  ['Post or find a project', 'Clients describe the work, freelancers send a price and timeline.'],
  ['Agree on milestones', 'Scope, amount and due date are written down before work starts.'],
  ['Fund, deliver, approve', 'Each milestone is funded up front and released only after approval.'],
];

/** The lifecycle steps light up one after another, with the rail filling behind them. */
function Track() {
  const active = useCycle(TRACK.length, { interval: 2600, staticIndex: TRACK.length - 1 });
  return (
    <ol className="relative mt-8 space-y-5">
      <span className="absolute bottom-3 left-[11px] top-3 w-px bg-white/10" aria-hidden="true" />
      <span className="absolute left-[11px] top-3 w-px bg-gradient-to-b from-accent-400 to-accent-300 transition-[height] duration-700 ease-out" style={{ height: `calc((100% - 24px) * ${active / (TRACK.length - 1)})` }} aria-hidden="true" />
      {TRACK.map(([t, d], i) => {
        const done = i < active;
        const now = i === active;
        return (
          <li key={t} className="relative flex animate-rise gap-4" style={{ animationDelay: `${250 + i * 120}ms` }}>
            <span className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-colors duration-500 ${now || done ? 'bg-accent-500 text-white' : 'bg-navy-800 text-accent-300 ring-1 ring-accent-400/60'}`}>
              {now && <span className="absolute inset-0 animate-ping rounded-full bg-accent-400/40 [animation-iteration-count:2]" aria-hidden="true" />}
              <span className="relative">{i + 1}</span>
            </span>
            <div className={`transition-opacity duration-500 ${now ? 'opacity-100' : 'opacity-70'}`}>
              <p className="font-semibold text-white">{t}</p>
              <p className="mt-0.5 text-sm leading-6 text-navy-200">{d}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Testimonial() {
  const { data } = useFetch(() => api.get('/freelancers/testimonials', { params: { limit: 1 } }).then(unwrap), []);
  const r = data?.reviews?.[0];
  if (!r) return null;
  return (
    <figure className="animate-rise rounded-2xl border [@media(max-height:860px)]:hidden [animation-delay:600ms] border-white/10 bg-white/[0.04] p-5">
      <div className="flex gap-0.5" aria-label={`Rated ${Number(r.rating_overall).toFixed(1)} out of 5`}>
        {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`h-4 w-4 ${i <= Math.round(r.rating_overall) ? 'fill-amber-400 text-amber-400' : 'text-white/20'}`} aria-hidden="true" />)}
      </div>
      <blockquote className="mt-3 text-[15px] leading-7 text-white">“{r.comment}”</blockquote>
      <figcaption className="mt-4 flex items-center gap-3 text-sm">
        <Avatar src={r.reviewer_avatar} name={r.reviewer_name} size="sm" ring={false} />
        <span>
          <span className="block font-semibold text-white">{r.reviewer_name}</span>
          <span className="block text-xs text-navy-200">{r.reviewer_role === 'client' ? (r.reviewer_company || 'Client') : (r.reviewer_title || 'Freelancer')}, on “{r.contract_title}”</span>
        </span>
      </figcaption>
    </figure>
  );
}

export default function AuthLayout() {
  const { data: stats } = useFetch(() => catalogService.publicStats(), []);
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <ScrollManager />
      <aside className="relative hidden overflow-hidden bg-navy-900 p-10 text-white lg:flex lg:flex-col lg:justify-between lg:gap-8 xl:px-14">
        <div className="bg-grid-dark pointer-events-none absolute inset-0 animate-grid-pan" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-40 top-1/3 h-[30rem] w-[30rem] animate-glow rounded-full bg-accent-500/15 blur-3xl" aria-hidden="true" />
        <FloatingChips items={AUTH_CHIPS} className="hidden 2xl:block" />
        <div className="relative"><Logo light /></div>

        <div className="relative max-w-md">
          <h2 className="animate-rise font-display text-display-md font-bold text-white [animation-delay:100ms]">Work that is agreed, delivered and paid, one milestone at a time.</h2>
          <Track />
          <ActivityTicker className="mt-7 animate-rise [animation-delay:700ms]" />
        </div>

        <div className="relative space-y-5">
          <Testimonial />
          {stats && (
            <p className="num animate-rise text-sm text-navy-200 [animation-delay:750ms]">
              <CountUp value={stats.freelancers} className="font-bold text-white" /> freelancers, <CountUp value={stats.clients} className="font-bold text-white" /> clients and <CountUp value={stats.open_jobs} className="font-bold text-white" /> open jobs on the platform right now.
            </p>
          )}
        </div>
      </aside>

      <div className="flex flex-col bg-white">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8">
          <div className="lg:invisible"><Logo /></div>
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-ink-500 hover:text-navy-800"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to site</Link>
        </div>
        <main id="main" className="flex flex-1 items-center justify-center px-5 pb-16 pt-4 sm:px-8">
          <div className="w-full max-w-[26rem] animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
