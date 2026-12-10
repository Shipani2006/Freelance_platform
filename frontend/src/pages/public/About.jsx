import { useEffect } from 'react';
import {
  ShieldCheck, Wallet, Scale, Users, FileSignature, MessagesSquare, Star, ClipboardList, BadgeCheck, CheckCircle2, AlertTriangle, ArrowRight,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import api, { unwrap } from '../../services/api.js';
import { catalogService } from '../../services/catalogService.js';
import Button from '../../components/ui/Button.jsx';
import { Breadcrumbs } from '../../components/ui/PageHeader.jsx';
import { inr } from '../../components/ui/formatters.js';

const LIFECYCLE = [
  { icon: ClipboardList, title: 'A job is posted', text: 'The client sets scope, required skills, budget type and an optional deadline. Drafts stay private until published.' },
  { icon: Users, title: 'Freelancers send proposals', text: 'Each proposal has a bid, a delivery time and a cover letter. Clients can shortlist, compare and reject.' },
  { icon: FileSignature, title: 'A contract is offered', text: 'Accepting a proposal creates a contract offer. The freelancer accepts it, and milestones are added up to the agreed amount.' },
  { icon: Wallet, title: 'Milestones are funded', text: 'The client pays for a milestone before work starts. The payment is verified on our server and recorded as held.' },
  { icon: CheckCircle2, title: 'Work is approved and released', text: 'The freelancer submits deliverables. The client approves or asks for a revision; approval releases the payment.' },
  { icon: Star, title: 'Both sides leave a review', text: 'After completion, client and freelancer rate each other on quality, communication, timeliness and professionalism.' },
];

const ROLES = [
  { title: 'Clients', points: ['Post jobs and invite proposals', 'Compare bids, ratings and skills', 'Fund and approve milestones', 'Download receipts and spending reports'] },
  { title: 'Freelancers', points: ['Build a profile with portfolio and certificates', 'Send proposals on open jobs', 'Deliver milestones and get paid on approval', 'Track earnings and reviews'] },
  { title: 'Administrators', points: ['Verify freelancer documents', 'Moderate jobs and reviews', 'Decide disputes with evidence from both sides', 'Configure fees and platform settings'] },
];

export default function About() {
  const { data: info } = useFetch(() => api.get('/contact/info').then(unwrap), []);
  const { data: stats } = useFetch(() => catalogService.publicStats(), []);
  useEffect(() => { document.title = 'How FreelanceHub works'; }, []);
  const fee = info?.platformFeePercent;

  return (
    <div>
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div className="bg-grid-dark absolute inset-0" aria-hidden="true" />
        <div className="container-page relative py-16 sm:py-20">
          <Breadcrumbs light items={[{ label: 'Home', to: '/' }, { label: 'How it works' }]} className="mb-6" />
          <h1 className="max-w-3xl font-display text-[2.4rem] font-bold leading-[1.08] tracking-[-0.03em] text-white sm:text-display-lg">One place for the whole project, from the first proposal to the final payment.</h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-navy-100">
            FreelanceHub replaces informal hiring over chat and email with verified profiles, written milestone contracts and payments that are released only on approval.
          </p>
          {stats && (
            <p className="num mt-8 text-sm text-navy-200">
              Today: <b className="text-white">{stats.freelancers}</b> freelancers, <b className="text-white">{stats.clients}</b> clients, <b className="text-white">{stats.open_jobs}</b> open jobs and <b className="text-white">{stats.completed_contracts}</b> completed contracts.
            </p>
          )}
        </div>
      </section>

      <section className="container-page grid gap-10 py-16 lg:grid-cols-2">
        <div>
          <h2 className="text-display-sm font-bold">The problem</h2>
          <p className="mt-3 max-w-[62ch] leading-7 text-ink-600">Hiring through social media or personal contacts has no verified profiles, no written scope and no payment protection. Clients risk paying for work that never arrives; freelancers risk delivering and never being paid.</p>
        </div>
        <div>
          <h2 className="text-display-sm font-bold">Our approach</h2>
          <p className="mt-3 max-w-[62ch] leading-7 text-ink-600">Every engagement becomes a contract split into milestones. Each milestone is funded before work starts and released after approval, with chat, files, reviews and an admin-run dispute process around it.</p>
        </div>
      </section>

      <section id="hiring" className="scroll-mt-20 border-y border-line bg-white py-16">
        <div className="container-page">
          <h2 className="text-display-sm font-bold sm:text-display-md">The project lifecycle</h2>
          <p className="mt-2 max-w-2xl text-ink-500">Six steps every project goes through on FreelanceHub.</p>
          <ol className="mt-10 grid gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
            {LIFECYCLE.map((s, i) => (
              <li key={s.title} className="relative pl-14">
                <span className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full bg-navy-800 font-display text-sm font-bold text-white">{i + 1}</span>
                <h3 className="flex items-center gap-2 text-lg font-semibold"><s.icon className="h-5 w-5 text-accent-600" aria-hidden="true" />{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-ink-600">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="payments" className="container-page scroll-mt-20 py-16">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <h2 className="text-display-sm font-bold sm:text-display-md">Payments and fees</h2>
            <p className="mt-3 leading-7 text-ink-600">Clients fund each milestone before work starts. The payment is verified with the provider on our server (Razorpay test mode, or a clearly labelled simulated gateway in development) and recorded as held in the platform ledger.</p>
            <p className="mt-3 leading-7 text-ink-600">When the client approves the delivered work, the milestone amount minus the platform service fee is released to the freelancer. Refunds follow dispute decisions.</p>
            <div className="mt-6 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p>Held funds are tracked by the platform ledger for this academic project. FreelanceHub is not a regulated escrow service, and payments run in test mode.</p>
            </div>
          </div>
          <dl className="grid h-fit gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
            {[
              ['Service fee on released payments', fee !== undefined ? `${fee}%` : '…', 'Deducted from each released milestone. Set by administrators.'],
              ['Posting a job', 'Free', info ? `Minimum budget ${inr(info.minJobBudget)}.` : ''],
              ['Proposals per day', info ? info.maxProposalsPerDay : '…', 'Limit per freelancer, to keep proposals considered.'],
              ['Currency', info?.currency || 'INR', 'All amounts are shown in Indian rupees.'],
            ].map(([label, value, hint]) => (
              <div key={label} className="bg-white p-6">
                <dt className="text-sm text-ink-500">{label}</dt>
                <dd className="num mt-1 font-display text-3xl font-bold text-ink-900">{value}</dd>
                {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="trust" className="scroll-mt-20 bg-navy-900 py-16 text-white">
        <div className="container-page">
          <h2 className="text-display-sm font-bold text-white sm:text-display-md">Who does what</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {ROLES.map((r) => (
              <div key={r.title} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <h3 className="font-sans text-lg font-semibold text-white">{r.title}</h3>
                <ul className="mt-4 space-y-2.5 text-sm text-navy-100">
                  {r.points.map((p) => <li key={p} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" aria-hidden="true" />{p}</li>)}
                </ul>
              </div>
            ))}
          </div>
          <ul className="mt-10 grid gap-6 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {[[ShieldCheck, 'Security first', 'JWT sessions, bcrypt-hashed passwords, input validation, rate limits and checked uploads.'], [BadgeCheck, 'Verified profiles', 'Admins review freelancer documents before awarding the verified badge.'], [MessagesSquare, 'Real-time messaging', 'Chat with read receipts and file sharing, linked to jobs and contracts.'], [Scale, 'Fair disputes', 'Evidence from both parties, decided and logged by an administrator.']].map(([Icon, t, d]) => (
              <li key={t}><Icon className="h-6 w-6 text-accent-400" aria-hidden="true" /><p className="mt-3 font-semibold text-white">{t}</p><p className="mt-1 leading-6 text-navy-200">{d}</p></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="container-page py-16">
        <div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h2 className="text-display-sm font-bold">Project team</h2>
            <p className="mt-2 text-ink-600">CS8611 Mini Project, Department of Information Technology, Chennai Institute of Technology.</p>
            <p className="mt-1 text-ink-600">Shipani (23IT157) and V Keerthana (23IT173). Supervisor: Dr. A R Kavitha, Professor and Head of the Department.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button to="/register" variant="accent" size="lg" iconRight={ArrowRight}>Create an account</Button>
            <Button to="/contact" variant="secondary" size="lg">Contact us</Button>
          </div>
        </div>
      </section>
    </div>
  );
}
