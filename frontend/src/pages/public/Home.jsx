import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, ShieldCheck, FileSignature, Wallet, MessagesSquare, Star, Scale, ArrowRight, Code, Smartphone, Palette,
  PenTool, Brain, Megaphone, Video, Server, Layers, UserPlus, Send, CheckCircle2, Quote,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { catalogService } from '../../services/catalogService.js';
import { jobService } from '../../services/jobService.js';
import { profileService } from '../../services/profileService.js';
import JobCard from '../../components/common/JobCard.jsx';
import FreelancerCard from '../../components/common/FreelancerCard.jsx';
import Button from '../../components/ui/Button.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';

const ICONS = { code: Code, smartphone: Smartphone, palette: Palette, 'pen-tool': PenTool, brain: Brain, megaphone: Megaphone, video: Video, server: Server };

const STEPS = [
  { icon: UserPlus, title: 'Create your account', text: 'Sign up as a client or freelancer and build a verified profile.' },
  { icon: Send, title: 'Post a job or send proposals', text: 'Clients describe the work; freelancers bid with a price and timeline.' },
  { icon: FileSignature, title: 'Agree on a milestone contract', text: 'Scope, price and due dates are agreed before any work begins.' },
  { icon: CheckCircle2, title: 'Approve work, release payment', text: 'Funds are held per milestone and released when the client approves.' },
];

const BENEFITS = [
  { icon: ShieldCheck, title: 'Verified profiles', text: 'Skills, portfolio, certifications and admin verification help you hire with confidence.' },
  { icon: Wallet, title: 'Milestone payments', text: 'Escrow-style holding per milestone protects clients and guarantees freelancers get paid.' },
  { icon: FileSignature, title: 'Structured contracts', text: 'Every engagement has clear deliverables, amounts and deadlines.' },
  { icon: MessagesSquare, title: 'Real-time collaboration', text: 'Chat, share files and get notified the moment something changes.' },
  { icon: Star, title: 'Two-way reviews', text: 'Clients and freelancers rate each other after every completed contract.' },
  { icon: Scale, title: 'Fair dispute handling', text: 'Admins review evidence from both sides before releasing or refunding funds.' },
];

const TESTIMONIALS = [
  { name: 'Startup founder', role: 'Client', text: 'Milestone payments made it easy to trust a freelancer I had never met. We shipped our store in five weeks.' },
  { name: 'UI/UX designer', role: 'Freelancer', text: 'I always know the scope and the money is already funded before I start. No more chasing invoices.' },
  { name: 'Agency owner', role: 'Client', text: 'Comparing proposals side by side with ratings and matching skills saved us hours of screening.' },
];

function Hero() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('jobs');
  const [q, setQ] = useState('');
  const { data: stats } = useFetch(() => catalogService.publicStats(), []);

  const submit = (e) => {
    e.preventDefault();
    navigate(`/${mode === 'jobs' ? 'jobs' : 'freelancers'}${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
  };

  return (
    <section className="relative overflow-hidden bg-navy-900">
      <div className="absolute -left-32 top-10 h-96 w-96 rounded-full bg-accent-500/20 blur-3xl" />
      <div className="absolute -right-20 -top-20 h-[28rem] w-[28rem] rounded-full bg-navy-500/30 blur-3xl" />
      <div className="container-page relative grid items-center gap-12 py-20 lg:grid-cols-2 lg:py-28">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-accent-300 ring-1 ring-white/20">
            <ShieldCheck className="h-3.5 w-3.5" /> Milestone contracts · protected payments
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight text-white sm:text-5xl">
            Hire skilled freelancers.<br /><span className="text-accent-400">Get work done safely.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-navy-100">Post a project, compare proposals, agree on milestones and pay only for approved work, all in one trusted workspace.</p>

          <form onSubmit={submit} className="mt-8 rounded-2xl bg-white p-2 shadow-xl">
            <div className="flex gap-1 px-2 pb-2 pt-1">
              {[['jobs', 'Find work'], ['talent', 'Find talent']].map(([v, l]) => (
                <button key={v} type="button" onClick={() => setMode(v)} className={`rounded-md px-3 py-1 text-sm font-medium ${mode === v ? 'bg-navy-800 text-white' : 'text-slate-500 hover:bg-slate-100'}`}>{l}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} className="w-full rounded-xl border-0 bg-slate-50 py-3 pl-10 pr-3 text-sm focus:ring-2 focus:ring-navy-100" placeholder={mode === 'jobs' ? 'Try "React", "logo design", "SEO"...' : 'Search by name, skill or title...'} />
              </div>
              <Button type="submit" variant="accent" size="lg">Search</Button>
            </div>
          </form>

          {stats && (
            <dl className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-4">
              {[['Freelancers', stats.freelancers], ['Clients', stats.clients], ['Open jobs', stats.open_jobs], ['Completed', stats.completed_contracts]].map(([l, v]) => (
                <div key={l}><dt className="text-xs uppercase tracking-wide text-navy-300">{l}</dt><dd className="mt-1 text-2xl font-bold text-white">{v}</dd></div>
              ))}
            </dl>
          )}
        </div>

        <div className="hidden lg:block">
          <div className="relative mx-auto max-w-md">
            <div className="card rotate-1 p-6">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Contract · Landing page redesign</p>
                <span className="rounded-full bg-accent-50 px-2 py-0.5 text-xs font-medium text-accent-700">Active</span>
              </div>
              {[['Design mockups', 'Payment Released', 'bg-navy-50 text-navy-700'], ['Development', 'Held (Escrow)', 'bg-violet-50 text-violet-700'], ['Launch & handover', 'Pending', 'bg-amber-50 text-amber-700']].map(([t, s, c], i) => (
                <div key={t} className="mt-4 flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold">{i + 1}</span>
                  <span className="flex-1 text-sm">{t}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${c}`}>{s}</span>
                </div>
              ))}
            </div>
            <div className="card absolute -bottom-10 -left-10 w-60 -rotate-2 p-4">
              <p className="text-xs text-slate-500">Milestone approved</p>
              <p className="mt-1 text-lg font-bold text-accent-600">Payment released</p>
              <div className="mt-2 flex">{[1, 2, 3, 4, 5].map((i) => <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />)}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Section({ id, eyebrow, title, subtitle, children, action, className = '' }) {
  return (
    <section id={id} className={`py-16 sm:py-20 ${className}`}>
      <div className="container-page">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            {eyebrow && <p className="text-sm font-semibold uppercase tracking-wider text-accent-600">{eyebrow}</p>}
            <h2 className="mt-1 text-3xl font-bold">{title}</h2>
            {subtitle && <p className="mt-2 text-slate-500">{subtitle}</p>}
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}

export default function Home() {
  const { user } = useAuth();
  const categories = useFetch(() => catalogService.categories(), []);
  const jobs = useFetch(() => jobService.search({ limit: 6, sort: 'newest' }), []);
  const talent = useFetch(() => profileService.searchFreelancers({ limit: 4, sort: 'rating' }), []);

  return (
    <>
      <Hero />

      <Section eyebrow="Explore" title="Popular categories" subtitle="Find specialists across every kind of project.">
        {categories.loading ? <Spinner /> : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {(categories.data || []).map((c) => {
              const Icon = ICONS[c.icon] || Layers;
              return (
                <Link key={c.id} to={`/jobs?categoryId=${c.id}`} className="card group p-5 transition hover:-translate-y-0.5 hover:border-accent-300 hover:shadow-md">
                  <div className="mb-3 inline-flex rounded-lg bg-navy-50 p-2.5 text-navy-700 group-hover:bg-accent-50 group-hover:text-accent-600"><Icon className="h-5 w-5" /></div>
                  <p className="font-semibold">{c.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{c.open_jobs} open job{c.open_jobs === 1 ? '' : 's'}</p>
                </Link>
              );
            })}
          </div>
        )}
      </Section>

      <Section className="bg-white" eyebrow="Fresh opportunities" title="Featured projects" subtitle="The latest jobs posted by clients." action={<Button to="/jobs" variant="secondary" icon={ArrowRight}>Browse all jobs</Button>}>
        {jobs.loading ? <Spinner /> : jobs.data?.length ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{jobs.data.map((j) => <JobCard key={j.id} job={j} />)}</div>
        ) : <p className="text-slate-500">No open jobs yet. Be the first to <Link to="/register" className="link">post one</Link>.</p>}
      </Section>

      <Section eyebrow="Talent" title="Top-rated freelancers" subtitle="Highly rated professionals ready for your next project." action={<Button to="/freelancers" variant="secondary" icon={ArrowRight}>Find freelancers</Button>}>
        {talent.loading ? <Spinner /> : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{(talent.data || []).map((f) => <FreelancerCard key={f.id} f={f} />)}</div>
        )}
      </Section>

      <Section id="how-it-works" className="bg-white" eyebrow="How it works" title="From idea to paid, in four steps">
        <div className="grid gap-6 md:grid-cols-4">
          {STEPS.map((s, i) => (
            <div key={s.title} className="relative rounded-2xl border border-slate-200 p-6">
              <span className="absolute right-5 top-5 text-4xl font-extrabold text-slate-100">{i + 1}</span>
              <div className="mb-4 inline-flex rounded-xl bg-accent-50 p-3 text-accent-600"><s.icon className="h-6 w-6" /></div>
              <h3 className="font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-slate-500">{s.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section eyebrow="Why FreelanceHub" title="Built for trust on both sides">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((b) => (
            <div key={b.title} className="card p-6">
              <b.icon className="h-6 w-6 text-navy-700" />
              <h3 className="mt-4 font-semibold">{b.title}</h3>
              <p className="mt-2 text-sm text-slate-500">{b.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section className="bg-white" eyebrow="Testimonials" title="What our users say">
        <div className="grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name} className="card p-6">
              <Quote className="h-6 w-6 text-accent-400" />
              <blockquote className="mt-3 text-sm text-slate-600">{t.text}</blockquote>
              <figcaption className="mt-4 text-sm font-semibold">{t.name} <span className="font-normal text-slate-400">· {t.role}</span></figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <section className="py-16">
        <div className="container-page">
          <div className="relative overflow-hidden rounded-3xl bg-navy-800 px-8 py-14 text-center sm:px-16">
            <div className="absolute -right-10 -top-10 h-64 w-64 rounded-full bg-accent-500/20 blur-3xl" />
            <h2 className="relative text-3xl font-bold text-white">Ready to get started?</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-navy-100">Join as a client to hire talent, or as a freelancer to find your next project.</p>
            <div className="relative mt-8 flex flex-wrap justify-center gap-3">
              {user ? <Button to={homeFor(user)} variant="accent" size="lg">Go to dashboard</Button> : (
                <>
                  <Button to="/register?role=client" variant="accent" size="lg">Hire talent</Button>
                  <Button to="/register?role=freelancer" variant="secondary" size="lg">Find work</Button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
