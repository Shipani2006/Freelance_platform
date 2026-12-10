import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { MapPin, Send, Clock, LifeBuoy, Wallet, Scale, CheckCircle2, ChevronDown } from 'lucide-react';
import { catalogService } from '../../services/catalogService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Input, Select, Textarea } from '../../components/ui/Field.jsx';
import Button from '../../components/ui/Button.jsx';
import { Breadcrumbs } from '../../components/ui/PageHeader.jsx';

const TOPICS = ['Account and login', 'Payments and refunds', 'A contract or milestone', 'Report a job or user', 'Something else'];

const FAQ = [
  ['When does a freelancer get paid?', 'When the client approves a submitted milestone, its amount minus the service fee is released to the freelancer.'],
  ['What if the work is not delivered?', 'The client can request a revision, or open a dispute on the milestone. An administrator reviews evidence from both sides and decides to release, refund or reject.'],
  ['Is FreelanceHub a regulated escrow?', 'No. Held funds are tracked in the platform ledger for this academic project and payments run in test mode.'],
  ['How do I get the verified badge?', 'Freelancers can upload a supporting document from their profile. An administrator reviews it and awards the badge.'],
];

const EMPTY = { name: '', email: '', topic: '', subject: '', message: '' };

export default function Contact() {
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => { document.title = 'Contact - FreelanceHub'; }, []);
  useEffect(() => { if (user) setForm((f) => ({ ...f, name: f.name || user.fullName, email: f.email || user.email })); }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email';
    if (form.subject.trim().length < 3) errs.subject = 'Enter a subject';
    if (form.message.trim().length < 10) errs.message = 'Message must be at least 10 characters';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    try {
      const subject = form.topic ? `${form.topic}: ${form.subject.trim()}` : form.subject.trim();
      await catalogService.contact({ name: form.name.trim(), email: form.email.trim(), subject: subject.slice(0, 150), message: form.message.trim() });
      toast.success('Message sent');
      setSent(true);
      setForm(EMPTY);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <section className="border-b border-line bg-white">
        <div className="container-page py-10">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Contact' }]} className="mb-3" />
          <h1 className="text-display-sm font-bold sm:text-display-md">Contact support</h1>
          <p className="mt-1 max-w-2xl text-ink-500">Questions about an account, a payment or a contract? Send us a message and the admin team will reply by email.</p>
        </div>
      </section>

      <div className="container-page grid gap-8 py-10 lg:grid-cols-[1fr_360px]">
        <div className="card p-6 sm:p-8">
          {sent ? (
            <div className="py-10 text-center" role="status">
              <CheckCircle2 className="mx-auto h-12 w-12 text-accent-600" aria-hidden="true" />
              <h2 className="mt-4 text-display-sm font-bold">Message sent</h2>
              <p className="mx-auto mt-2 max-w-sm text-ink-500">Thanks for getting in touch. We usually reply within one business day.</p>
              <Button variant="secondary" className="mt-6" onClick={() => setSent(false)}>Send another message</Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5" noValidate>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input label="Your name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" required />
                <Input label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" required />
              </div>
              <Select label="Topic" value={form.topic} onChange={set('topic')} placeholder="Choose a topic (optional)" options={TOPICS.map((t) => ({ value: t, label: t }))} />
              <Input label="Subject" value={form.subject} onChange={set('subject')} error={errors.subject} maxLength={120} required />
              <Textarea label="Message" rows={6} value={form.message} onChange={set('message')} error={errors.message} hint={`${form.message.trim().length} / 5000 characters. Include a job or contract link if it is about one.`} maxLength={5000} required />
              <div className="flex flex-wrap items-center gap-4">
                <Button type="submit" icon={Send} loading={loading} size="lg">Send message</Button>
                <p className="text-xs text-ink-500">We only use your email to reply to this message.</p>
              </div>
            </form>
          )}
        </div>

        <aside className="space-y-4">
          <div className="card p-5">
            <ul className="space-y-4 text-sm">
              <li className="flex gap-3"><Clock className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" aria-hidden="true" /><div><p className="font-semibold text-ink-900">Response time</p><p className="text-ink-500">Usually within one business day.</p></div></li>
              <li className="flex gap-3"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" aria-hidden="true" /><div><p className="font-semibold text-ink-900">Department of IT</p><p className="text-ink-500">Chennai Institute of Technology, Chennai 600069</p></div></li>
            </ul>
          </div>
          <div className="card p-5">
            <p className="font-semibold text-ink-900">Faster routes</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/about#payments" className="flex items-center gap-2 rounded-lg p-2 text-ink-700 hover:bg-slate-50"><Wallet className="h-4 w-4 text-navy-600" aria-hidden="true" />How payments and fees work</Link></li>
              <li><Link to={user ? '/disputes' : '/login'} className="flex items-center gap-2 rounded-lg p-2 text-ink-700 hover:bg-slate-50"><Scale className="h-4 w-4 text-navy-600" aria-hidden="true" />Open a dispute on a contract</Link></li>
              <li><Link to="/forgot-password" className="flex items-center gap-2 rounded-lg p-2 text-ink-700 hover:bg-slate-50"><LifeBuoy className="h-4 w-4 text-navy-600" aria-hidden="true" />Reset your password</Link></li>
            </ul>
          </div>
        </aside>
      </div>

      <section className="container-page pb-16" aria-labelledby="faq-h">
        <h2 id="faq-h" className="text-display-sm font-bold">Common questions</h2>
        <div className="mt-6 divide-y divide-line rounded-xl border border-line bg-white">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded font-semibold text-ink-900">
                {q}<ChevronDown className="h-5 w-5 shrink-0 text-ink-400 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-2 max-w-[72ch] text-sm leading-6 text-ink-600">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
