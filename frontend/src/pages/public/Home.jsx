import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, ShieldCheck, FileSignature, Wallet, MessagesSquare, Star, Scale, ArrowRight, Code, Smartphone, Palette,
  PenTool, Brain, Megaphone, Video, Server, Layers, UserPlus, Send, CheckCircle2, BadgeCheck, Lock, Users, Briefcase,
  ClipboardList, Banknote, Quote,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { catalogService } from '../../services/catalogService.js';
import { jobService } from '../../services/jobService.js';
import { profileService } from '../../services/profileService.js';
import api, { unwrap } from '../../services/api.js';
import JobCard from '../../components/common/JobCard.jsx';
import FreelancerCard from '../../components/common/FreelancerCard.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import { Skeleton, SkeletonList } from '../../components/ui/Spinner.jsx';
import { Stars } from '../../components/ui/StarRating.jsx';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';
import { timeAgo } from '../../utils/format.js';
import { budgetCompact } from '../../components/ui/formatters.js';
import { CountUp, FloatingChips, MilestoneDemo, RotatingWord } from '../../components/motion/FreelanceMotion.jsx';

const HIRE_WORDS = ['developers', 'designers', 'writers', 'marketers', 'video editors'];
const HERO_CHIPS = [
  { label: 'React', className: 'right-[6%] top-8' },
  { label: 'Figma', className: 'right-[44%] top-12' },
  { label: 'Copywriting', className: 'right-[3%] bottom-10' },
  { label: 'SEO', className: 'right-[46%] bottom-8' },
];

const ICONS = { code: Code, smartphone: Smartphone, palette: Palette, 'pen-tool': PenTool, brain: Brain, megaphone: Megaphone, video: Video, server: Server };

const FLOWS = {
  client: [
    { icon: ClipboardList, title: 'Post a job', text: 'Describe the work, the skills you need, your budget and deadline. Publishing is free.' },
    { icon: Users, title: 'Compare proposals', text: 'Shortlist freelancers by rating, matching skills, price and delivery time.' },
    { icon: FileSignature, title: 'Agree on milestones', text: 'Split the project into milestones, each with its own amount and due date.' },
    { icon: CheckCircle2, title: 'Approve and release', text: 'Fund a milestone, review the delivery, then release the payment when you are happy.' },
  ],
  freelancer: [
    { icon: UserPlus, title: 'Build your profile', text: 'Add your skills, rate, portfolio and certifications, then request verification.' },
    { icon: Send, title: 'Send proposals', text: 'Bid on open jobs with your price, timeline and a cover letter.' },
    { icon: Wallet, title: 'Start on funded work', text: 'The client funds each milestone before you begin, so the money is already there.' },
    { icon: Banknote, title: 'Get paid and reviewed', text: 'Approved milestones are released to you, and both sides leave a review.' },
  ],
};

const TRUST = [
  { icon: Wallet, title: 'Money held per milestone', text: 'Clients fund a milestone up front. It is released only after they approve the delivered work.' },
  { icon: ShieldCheck, title: 'Server-verified payments', text: 'Every payment is checked with the provider on our server before it is recorded as held.' },
  { icon: BadgeCheck, title: 'Verified freelancers', text: 'Freelancers can submit documents for admin verification and earn a verified badge.' },
  { icon: Scale, title: 'Disputes reviewed by people', text: 'If something goes wrong, an admin weighs evidence from both sides before funds move.' },
  { icon: MessagesSquare, title: 'Everything in writing', text: 'Chat, files, milestones and approvals stay attached to the contract for later reference.' },
  { icon: Lock, title: 'Private by default', text: 'Passwords are hashed, sessions are signed, and your contact details are never shown publicly.' },
];

/* -------------------------------------------------------------------------- */

function Hero({ stats, jobs }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState('jobs');
  const [q, setQ] = useState('');

  // Popular skills = the most requested skills across the latest open jobs (real data).
  const popular = useMemo(() => {
    const counts = new Map();
    (jobs || []).forEach((j) => (j.skills || []).forEach((s) => counts.set(s.name, (counts.get(s.name) || 0) + 1)));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name]) => name);
  }, [jobs]);

  const submit = (e) => {
    e.preventDefault();
    navigate(`/${mode === 'jobs' ? 'jobs' : 'freelancers'}${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
  };

  return (
    <section className="relative overflow-hidden bg-navy-900 text-white">
      <div className="bg-grid-dark pointer-events-none absolute inset-0 animate-grid-pan" aria-hidden="true" />
      <div className="pointer-events-none absolute -left-40 bottom-0 h-[26rem] w-[26rem] animate-glow rounded-full bg-accent-500/15 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-32 -top-32 h-[22rem] w-[22rem] animate-glow rounded-full bg-navy-400/20 blur-3xl [animation-delay:-3.5s]" aria-hidden="true" />
      <FloatingChips items={HERO_CHIPS} className="hidden xl:block" />
      <div className="container-page relative grid grid-cols-[minmax(0,1fr)] items-center gap-12 py-16 lg:grid-cols-[1.1fr_1fr] lg:py-24 xl:items-start xl:pb-40">
        <div>
          <p className="mb-5 inline-flex animate-rise items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1.5 pr-3.5 text-sm text-navy-100">
            <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-accent-500/20" aria-hidden="true"><span className="h-2 w-2 animate-pulse-dot rounded-full bg-accent-400" /></span>
            <span>Hire <RotatingWord words={HIRE_WORDS} className="font-semibold text-accent-300" /> by the milestone</span>
          </p>
          <h1 className="max-w-xl animate-rise [animation-delay:80ms] font-display text-[2.5rem] font-bold leading-[1.05] tracking-[-0.035em] text-white sm:text-display-xl">
            Hire for the project. Pay for each finished milestone.
          </h1>
          <p className="mt-6 max-w-lg animate-rise text-lg leading-8 text-navy-100 [animation-delay:160ms]">
            Find skilled freelancers, agree on milestones in writing, and release money only when the work is approved.
          </p>

          <form onSubmit={submit} className="mt-8 max-w-xl animate-rise rounded-2xl bg-white p-2 shadow-pop [animation-delay:240ms]" role="search">
            <div className="flex gap-1 px-1 pb-2 pt-1" role="radiogroup" aria-label="Search for">
              {[['jobs', 'Find work'], ['talent', 'Find talent']].map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={mode === v} onClick={() => setMode(v)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${mode === v ? 'bg-navy-800 text-white' : 'text-ink-500 hover:bg-slate-100 hover:text-ink-800'}`}>{l}</button>
              ))}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative flex-1">
                <span className="sr-only">{mode === 'jobs' ? 'Search jobs' : 'Search freelancers'}</span>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-400" aria-hidden="true" />
                <input value={q} onChange={(e) => setQ(e.target.value)} className="h-12 w-full rounded-xl border-0 bg-slate-100 pl-11 pr-3 text-[15px] text-ink-900 placeholder-ink-400 focus:bg-white focus:ring-2 focus:ring-navy-300"
                  placeholder={mode === 'jobs' ? 'Search jobs by skill or keyword' : 'Search by name, skill or title'} />
              </label>
              <Button type="submit" variant="accent" size="lg">Search</Button>
            </div>
          </form>

          {popular.length > 0 && (
            <div className="mt-5 flex animate-rise flex-wrap items-center gap-2 text-sm [animation-delay:320ms]">
              <span className="text-navy-200">In demand now:</span>
              {popular.map((s) => (
                <Link key={s} to={`/jobs?q=${encodeURIComponent(s)}`} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-navy-50 transition hover:border-accent-400 hover:bg-white/10">{s}</Link>
              ))}
            </div>
          )}
        </div>

        <LiveBoard jobs={jobs} openCount={stats?.open_jobs} />
      </div>
    </section>
  );
}

/** The signature element: the real job board, as it is right now. */
function LiveBoard({ jobs, openCount }) {
  const rows = (jobs || []).slice(0, 4);
  return (
    <div className="relative animate-slide-in-right [animation-delay:200ms]">
      <div className="rounded-2xl border border-white/10 bg-navy-950/60 p-2 shadow-pop backdrop-blur">
        <div className="flex items-center justify-between px-3 pb-2.5 pt-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full bg-accent-400" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent-400" />
            </span>
            Just posted
          </p>
          {openCount !== undefined && <Link to="/jobs" className="num text-xs font-medium text-navy-200 hover:text-white">{openCount} open job{openCount === 1 ? '' : 's'}</Link>}
        </div>
        <ul className="space-y-1.5">
          {!jobs && Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="rounded-xl bg-white p-4"><Skeleton className="h-4 w-3/4" /><Skeleton className="mt-3 h-3 w-1/3" /></li>
          ))}
          {jobs && !rows.length && <li className="rounded-xl bg-white p-6 text-center text-sm text-ink-500">No open jobs right now. New projects appear here as soon as they are posted.</li>}
          {rows.map((j, i) => (
            <li key={j.id} className="animate-rise" style={{ animationDelay: `${380 + i * 90}ms` }}>
              <Link to={`/jobs/${j.id}`} className="group flex items-start gap-4 rounded-xl bg-white p-4 transition hover:bg-navy-50">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink-900 group-hover:text-navy-700">{j.title}</p>
                  <p className="mt-1 truncate text-xs text-ink-500">{j.category_name} · {timeAgo(j.published_at || j.created_at)} · {j.proposals_count} proposal{j.proposals_count === 1 ? '' : 's'}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="num font-display text-base font-bold text-ink-900">{budgetCompact(j)}</p>
                  <p className="text-[11px] text-ink-500">{j.budget_type === 'hourly' ? 'hourly' : 'fixed'}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="absolute -bottom-[14.5rem] -left-12 hidden animate-rise [animation-delay:900ms] xl:block">
        <div className="animate-float"><MilestoneDemo /></div>
      </div>
    </div>
  );
}

function StatsStrip({ stats, rating }) {
  const items = stats ? [
    [stats.open_jobs, 'open jobs'],
    [stats.freelancers, 'freelancers'],
    [stats.clients, 'clients hiring'],
    [stats.completed_contracts, 'contracts completed'],
    ...(rating?.count ? [[Number(rating.average).toFixed(1), `average rating from ${rating.count} review${rating.count === 1 ? '' : 's'}`]] : []),
  ] : null;
  return (
    <section aria-label="Platform statistics" className="border-b border-line bg-white">
      <div className="container-page">
        <dl className="grid grid-cols-2 divide-line sm:grid-cols-3 lg:grid-cols-5 lg:divide-x">
          {items ? items.map(([v, l]) => (
            <div key={l} className="px-2 py-6 lg:px-6 lg:first:pl-0">
              <dd className="num font-display text-3xl font-bold tracking-tight text-navy-900"><CountUp value={v} decimals={String(v).includes('.') ? 1 : 0} /></dd>
              <dt className="mt-1 text-sm text-ink-500">{l}</dt>
            </div>
          )) : Array.from({ length: 5 }).map((_, i) => <div key={i} className="px-2 py-6 lg:px-6"><Skeleton className="h-8 w-16" /><Skeleton className="mt-2 h-3 w-24" /></div>)}
        </dl>
      </div>
    </section>
  );
}

function SectionHead({ title, subtitle, action, id }) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div className="max-w-2xl">
        <h2 id={id} className="text-display-sm font-bold sm:text-display-md">{title}</h2>
        {subtitle && <p className="mt-2 text-base leading-7 text-ink-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function Categories({ categories }) {
  return (
    <section className="py-16 sm:py-20" aria-labelledby="cat-h">
      <div className="container-page">
        <SectionHead id="cat-h" title="Browse by category" subtitle="Open jobs in each area, counted live from the job board." />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {!categories ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="card p-5"><Skeleton className="h-10 w-10" /><Skeleton className="mt-4 h-4 w-2/3" /><Skeleton className="mt-2 h-3 w-full" /></div>)
            : categories.map((c) => {
              const Icon = ICONS[c.icon] || Layers;
              const n = Number(c.open_jobs);
              return (
                <Link key={c.id} to={`/jobs?categoryId=${c.id}`} className="card card-hover group flex flex-col p-5">
                  <div className="flex items-start justify-between">
                    <span className="inline-flex rounded-xl bg-navy-50 p-2.5 text-navy-700 transition-colors group-hover:bg-navy-800 group-hover:text-white"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <span className={`num rounded-full px-2.5 py-0.5 text-xs font-semibold ${n ? 'bg-accent-50 text-accent-700' : 'bg-slate-100 text-ink-500'}`}>{n} open</span>
                  </div>
                  <p className="mt-4 font-display text-[1.05rem] font-semibold text-ink-900">{c.name}</p>
                  {c.description && <p className="mt-1 line-clamp-2 text-sm text-ink-500">{c.description}</p>}
                </Link>
              );
            })}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const [who, setWho] = useState('client');
  const steps = FLOWS[who];
  return (
    <section id="how-it-works" className="scroll-mt-20 border-y border-line bg-white py-16 sm:py-20" aria-labelledby="how-h">
      <div className="container-page">
        <div className="mb-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h2 id="how-h" className="text-display-sm font-bold sm:text-display-md">How a project runs</h2>
            <p className="mt-2 text-base leading-7 text-ink-500">The same four steps every time, whichever side you are on.</p>
          </div>
          <Tabs variant="pills" className="!mb-0 w-fit" value={who} onChange={setWho} tabs={[{ value: 'client', label: 'I want to hire' }, { value: 'freelancer', label: 'I want to work' }]} />
        </div>
        <ol className="relative grid gap-8 md:grid-cols-4 md:gap-6">
          <span className="absolute left-[19px] top-5 hidden h-0.5 w-[calc(100%-38px)] bg-gradient-to-r from-accent-500 via-navy-200 to-navy-200 md:block" aria-hidden="true" />
          {steps.map((s, i) => (
            <li key={s.title} className="relative flex gap-4 md:block">
              <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold ring-4 ring-white ${i === steps.length - 1 ? 'bg-accent-600 text-white' : 'bg-navy-800 text-white'}`}>{i + 1}</span>
              <div className="md:mt-5">
                <h3 className="flex items-center gap-2 text-lg font-semibold"><s.icon className="h-5 w-5 text-accent-600" aria-hidden="true" />{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-ink-600">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-10">
          <Button to={who === 'client' ? '/register?role=client' : '/register?role=freelancer'} variant="primary" iconRight={ArrowRight}>
            {who === 'client' ? 'Post your first job' : 'Create a freelancer profile'}
          </Button>
        </div>
      </div>
    </section>
  );
}

function Testimonials({ data }) {
  const reviews = data?.reviews || [];
  if (data && !reviews.length) return null;
  return (
    <section className="py-16 sm:py-20" aria-labelledby="t-h">
      <div className="container-page">
        <SectionHead
          id="t-h"
          title="From completed contracts"
          subtitle="Recent reviews left by clients and freelancers after a contract was finished."
          action={data?.summary?.count ? (
            <div className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3">
              <span className="num font-display text-3xl font-bold text-ink-900">{data.summary.average.toFixed(1)}</span>
              <span><Stars value={data.summary.average} showValue={false} /><span className="block text-xs text-ink-500">{data.summary.count} review{data.summary.count === 1 ? '' : 's'} on the platform</span></span>
            </div>
          ) : null}
        />
        {!data ? <SkeletonList count={3} layout="grid" gridClass="md:grid-cols-3" /> : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <figure key={r.id} className="card flex flex-col p-6">
                <div className="flex items-center justify-between">
                  <Stars value={r.rating_overall} size="h-4 w-4" showValue={false} />
                  <Quote className="h-5 w-5 text-navy-100" aria-hidden="true" />
                </div>
                <blockquote className="mt-4 flex-1 text-[15px] leading-7 text-ink-800">“{r.comment}”</blockquote>
                <figcaption className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
                  <Avatar src={r.reviewer_avatar} name={r.reviewer_name} size="sm" />
                  <div className="min-w-0 text-sm">
                    <p className="truncate font-semibold text-ink-900">{r.reviewer_name}</p>
                    <p className="truncate text-xs text-ink-500">
                      {r.reviewer_role === 'client' ? `Client${r.reviewer_company ? `, ${r.reviewer_company}` : ''}` : (r.reviewer_title || 'Freelancer')}
                      {' '}about{' '}
                      {r.reviewee_role === 'freelancer'
                        ? <Link to={`/freelancers/${r.reviewee_id}`} className="font-medium text-navy-700 hover:underline">{r.reviewee_name}</Link>
                        : <Link to={`/clients/${r.reviewee_id}`} className="font-medium text-navy-700 hover:underline">{r.reviewee_name}</Link>}
                    </p>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Trust() {
  return (
    <section className="relative overflow-hidden bg-navy-900 py-16 text-white sm:py-24" aria-labelledby="trust-h">
      <div className="bg-grid-dark pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="container-page relative grid gap-12 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <h2 id="trust-h" className="text-display-sm font-bold text-white sm:text-display-md">Built so neither side has to take it on trust</h2>
          <p className="mt-4 max-w-md leading-7 text-navy-100">Clients do not pay for work they have not seen. Freelancers do not start work that has not been funded. The milestone contract sits in the middle.</p>
          <p className="mt-6 max-w-md rounded-xl border border-white/10 bg-white/5 p-4 text-sm leading-6 text-navy-100">
            Payments run in test mode. Held funds are tracked in the platform ledger and are not a regulated escrow service.
            <Link to="/about#payments" className="ml-1 font-semibold text-accent-300 hover:text-accent-200">How payments work</Link>
          </p>
        </div>
        <ul className="grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-2">
          {TRUST.map((t) => (
            <li key={t.title} className="bg-navy-900 p-6">
              <t.icon className="h-6 w-6 text-accent-400" aria-hidden="true" />
              <h3 className="mt-4 font-sans text-base font-semibold text-white">{t.title}</h3>
              <p className="mt-1.5 text-sm leading-6 text-navy-200">{t.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Cta() {
  const { user } = useAuth();
  if (user) {
    return (
      <section className="py-16">
        <div className="container-page">
          <div className="card flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-display-sm font-bold">Welcome back, {user.fullName.split(' ')[0]}</h2>
              <p className="mt-1 text-ink-500">Pick up where you left off.</p>
            </div>
            <Button to={homeFor(user)} size="lg" iconRight={ArrowRight}>Go to dashboard</Button>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className="py-16 sm:py-20">
      <div className="container-page grid gap-4 md:grid-cols-2">
        <div className="relative overflow-hidden rounded-2xl bg-navy-800 p-8 text-white sm:p-10">
          <Briefcase className="h-8 w-8 text-accent-300" aria-hidden="true" />
          <h2 className="mt-5 text-display-sm font-bold text-white">Have a project?</h2>
          <p className="mt-2 max-w-sm leading-7 text-navy-100">Post it for free, compare proposals and only pay for milestones you approve.</p>
          <Button to="/register?role=client" variant="white" size="lg" className="mt-6" iconRight={ArrowRight}>Hire a freelancer</Button>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-accent-200 bg-accent-50 p-8 sm:p-10">
          <Star className="h-8 w-8 text-accent-600" aria-hidden="true" />
          <h2 className="mt-5 text-display-sm font-bold">Looking for work?</h2>
          <p className="mt-2 max-w-sm leading-7 text-ink-600">Build a profile, send proposals and get paid as each milestone is approved.</p>
          <Button to="/register?role=freelancer" variant="accent" size="lg" className="mt-6" iconRight={ArrowRight}>Start freelancing</Button>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const stats = useFetch(() => catalogService.publicStats(), []);
  const categories = useFetch(() => catalogService.categories(), []);
  const latest = useFetch(() => jobService.search({ limit: 10, sort: 'newest' }), []);
  const talent = useFetch(() => profileService.searchFreelancers({ limit: 4, sort: 'rating' }), []);
  const testimonials = useFetch(() => api.get('/freelancers/testimonials', { params: { limit: 6 } }).then(unwrap), []);

  const sortedCats = useMemo(() => (categories.data ? [...categories.data].sort((a, b) => b.open_jobs - a.open_jobs || a.name.localeCompare(b.name)) : null), [categories.data]);
  const featured = (latest.data || []).slice(0, 6);

  return (
    <>
      <Hero stats={stats.data} jobs={latest.loading && !latest.data ? null : latest.data || []} />
      <StatsStrip stats={stats.data} rating={testimonials.data?.summary} />
      <Categories categories={categories.error ? [] : sortedCats} />

      <section className="pb-16 sm:pb-20" aria-labelledby="jobs-h">
        <div className="container-page">
          <SectionHead id="jobs-h" title="Latest projects" subtitle="Recently posted jobs that are accepting proposals."
            action={<Button to="/jobs" variant="secondary" iconRight={ArrowRight}>{latest.meta ? `See all ${latest.meta.total} jobs` : 'Browse jobs'}</Button>} />
          {latest.loading && !latest.data ? <SkeletonList count={3} layout="grid" gridClass="md:grid-cols-2 lg:grid-cols-3" avatar={false} /> : featured.length ? (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 lg:grid-cols-3">{featured.map((j) => <JobCard key={j.id} job={j} />)}</div>
          ) : <p className="card p-8 text-center text-ink-500">No open jobs yet. <Link to="/register?role=client" className="link">Post the first one</Link>.</p>}
        </div>
      </section>

      <HowItWorks />

      <section className="py-16 sm:py-20" aria-labelledby="talent-h">
        <div className="container-page">
          <SectionHead id="talent-h" title="Top-rated freelancers" subtitle="Ranked by their average review score from completed contracts."
            action={<Button to="/freelancers" variant="secondary" iconRight={ArrowRight}>{talent.meta ? `See all ${talent.meta.total} freelancers` : 'Find freelancers'}</Button>} />
          {talent.loading && !talent.data ? <SkeletonList count={4} layout="grid" gridClass="sm:grid-cols-2 lg:grid-cols-4" /> : (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-4">{(talent.data || []).map((f) => <FreelancerCard key={f.id} f={f} />)}</div>
          )}
        </div>
      </section>

      <Trust />
      <Testimonials data={testimonials.error ? { reviews: [] } : testimonials.data} />
      <Cta />
    </>
  );
}
