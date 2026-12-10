import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, Clock, Eye, Lightbulb, Paperclip, Send, X,
} from 'lucide-react';
import useCatalog from '../../hooks/useCatalog.js';
import { jobService } from '../../services/jobService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { Input, Select, Textarea } from '../../components/ui/Field.jsx';
import FileInput from '../../components/ui/FileInput.jsx';
import SkillPicker from '../../components/common/SkillPicker.jsx';
import { AppHeader, Panel } from '../../components/app/Blocks.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import { budgetLabel, date, titleCase } from '../../utils/format.js';

const DRAFT_KEY = 'fh_job_draft';
const EMPTY = {
  title: '', description: '', categoryId: '', skills: [], experienceLevel: 'intermediate', budgetType: 'fixed',
  budgetMin: '', budgetMax: '', deadline: '', deliveryDays: '', additionalRequirements: '',
};
const STEPS = [
  { key: 'basics', label: 'Basics', fields: ['title', 'categoryId', 'experienceLevel'] },
  { key: 'details', label: 'Description & skills', fields: ['description', 'skills'] },
  { key: 'budget', label: 'Budget & timeline', fields: ['budgetMin', 'budgetMax', 'deadline', 'deliveryDays'] },
  { key: 'review', label: 'Review', fields: [] },
];
const TIPS = {
  basics: ['Start the title with the deliverable: "Build…", "Design…", "Write…".', 'Pick the level you can afford: experts bid higher but need less guidance.'],
  details: ['List concrete deliverables and what "done" looks like.', 'Mention existing assets, tech stack and how you prefer to communicate.', 'Choose 3–6 skills; freelancers are matched on them.'],
  budget: ['Fixed price suits clear scopes; hourly suits ongoing or uncertain work.', 'You fund the work milestone by milestone, so nothing is charged when you publish.'],
  review: ['Freelancers see exactly this preview.', 'Save a draft if you want to come back later.'],
};
const LEVELS = [
  { value: 'entry', label: 'Entry', note: 'Simple tasks, tight budget' },
  { value: 'intermediate', label: 'Intermediate', note: 'Solid experience, fair rates' },
  { value: 'expert', label: 'Expert', note: 'Complex work, top rates' },
];
const today = () => new Date().toISOString().slice(0, 10);

function Stepper({ step, onJump, maxReached }) {
  return (
    <ol className="mb-6 flex items-center gap-2 overflow-x-auto pb-1">
      {STEPS.map((s, i) => {
        const done = i < step; const on = i === step;
        return (
          <li key={s.key} className="flex shrink-0 items-center gap-2">
            <button type="button" disabled={i > maxReached} onClick={() => onJump(i)}
              className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-medium transition disabled:cursor-not-allowed ${on ? 'bg-navy-800 text-white' : done ? 'text-navy-800 hover:bg-navy-50' : 'text-slate-400'}`}>
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${on ? 'bg-white text-navy-800' : done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500'}`}>{done ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
              {s.label}
            </button>
            {i < STEPS.length - 1 && <span className="h-px w-6 bg-slate-300" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

/** How the job will look to freelancers. */
function Preview({ form, categories, skills, files, existing }) {
  const job = { budget_type: form.budgetType, budget_min: form.budgetMin || 0, budget_max: form.budgetMax || 0 };
  const cat = categories.find((c) => String(c.id) === String(form.categoryId));
  const chosen = skills.filter((s) => form.skills.includes(s.id));
  const att = [...existing.map((a) => a.file_name), ...files.map((f) => f.name)];
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <p className="text-xs text-slate-500">{cat?.name || 'No category'} · Posted just now</p>
      <h2 className="mt-1 text-xl font-bold text-slate-900">{form.title || 'Untitled job'}</h2>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="font-semibold text-emerald-700">{budgetLabel(job)}</span>
        <span className="text-slate-600">{form.budgetType === 'hourly' ? 'Hourly' : 'Fixed price'}</span>
        <span className="text-slate-600">{titleCase(form.experienceLevel)} level</span>
        {form.deliveryDays && <span className="inline-flex items-center gap-1 text-slate-600"><Clock className="h-4 w-4" />{form.deliveryDays} days</span>}
        {form.deadline && <span className="inline-flex items-center gap-1 text-slate-600"><CalendarDays className="h-4 w-4" />Due {date(form.deadline)}</span>}
      </div>
      <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">{form.description || 'No description yet.'}</p>
      {form.additionalRequirements && <><h3 className="mt-4 text-sm font-semibold">Additional requirements</h3><p className="mt-1 whitespace-pre-line text-sm text-slate-700">{form.additionalRequirements}</p></>}
      {chosen.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{chosen.map((s) => <Badge key={s.id}>{s.name}</Badge>)}</div>}
      {att.length > 0 && <ul className="mt-4 space-y-1 text-sm text-slate-600">{att.map((n) => <li key={n} className="inline-flex items-center gap-1.5 pr-4"><Paperclip className="h-3.5 w-3.5" />{n}</li>)}</ul>}
    </article>
  );
}

export default function PostJob() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const fromId = sp.get('from');
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { categories, skills } = useCatalog();
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const [existing, setExisting] = useState([]);
  const [removeIds, setRemoveIds] = useState([]);
  const [status, setStatus] = useState('draft');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(null);
  const [loading, setLoading] = useState(Boolean(id || fromId));
  const [step, setStep] = useState(0);
  const [maxReached, setMaxReached] = useState(editing ? STEPS.length - 1 : 0);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    const src = id || fromId;
    if (!src) {
      try {
        const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
        if (saved?.title || saved?.description) { setForm({ ...EMPTY, ...saved }); setRestored(true); }
      } catch { /* ignore broken draft */ }
      return;
    }
    jobService.get(src).then((j) => {
      if (!j.isOwner) { toast.error('You can only edit your own jobs'); navigate('/client/jobs'); return; }
      setForm({
        title: fromId ? `${j.title}`.slice(0, 190) : j.title, description: j.description, categoryId: j.category_id || '', skills: j.skills.map((s) => s.id),
        experienceLevel: j.experience_level, budgetType: j.budget_type, budgetMin: j.budget_min, budgetMax: j.budget_max,
        deadline: fromId || !j.deadline || j.deadline < today() ? '' : j.deadline, deliveryDays: j.delivery_days || '', additionalRequirements: j.additional_requirements || '',
      });
      if (id) { setExisting(j.attachments || []); setStatus(j.status); }
      if (fromId) toast.success('Copied from an earlier job. Review the details before publishing.', { id: 'job-copied' });
    }).catch((err) => toast.error(errorMessage(err))).finally(() => setLoading(false));
  }, [id, fromId, navigate]);

  // Autosave new (non-duplicated) job drafts locally so a refresh doesn't lose work.
  useEffect(() => {
    if (editing || loading || fromId) return undefined;
    const t = setTimeout(() => localStorage.setItem(DRAFT_KEY, JSON.stringify(form)), 500);
    return () => clearTimeout(t);
  }, [form, editing, loading, fromId]);

  const checks = useMemo(() => {
    const e = {};
    if (form.title.trim().length < 10) e.title = 'Use at least 10 characters';
    else if (form.title.trim().length > 200) e.title = 'Keep the title under 200 characters';
    if (!form.categoryId) e.categoryId = 'Choose a category';
    if (form.description.trim().length < 50) e.description = `Add ${50 - form.description.trim().length} more characters (minimum 50)`;
    if (!form.skills.length) e.skills = 'Select at least one skill';
    if (!(Number(form.budgetMin) > 0)) e.budgetMin = 'Enter a minimum';
    if (!(Number(form.budgetMax) > 0)) e.budgetMax = 'Enter a maximum';
    else if (Number(form.budgetMax) < Number(form.budgetMin)) e.budgetMax = 'Must be at least the minimum';
    if (form.deadline && form.deadline < today()) e.deadline = 'Deadline cannot be in the past';
    if (form.deliveryDays && !(Number(form.deliveryDays) >= 1 && Number(form.deliveryDays) <= 365)) e.deliveryDays = 'Between 1 and 365 days';
    return e;
  }, [form]);

  if (loading) return <PageSkeleton kpis={0} />;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const stepErrors = (i) => Object.fromEntries(Object.entries(checks).filter(([k]) => STEPS[i].fields.includes(k)));

  const next = () => {
    const e = stepErrors(step);
    setErrors(e);
    if (Object.keys(e).length) return;
    const n = Math.min(step + 1, STEPS.length - 1);
    setStep(n); setMaxReached((m) => Math.max(m, n));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const jump = (i) => {
    if (i <= step) return setStep(i);
    for (let s = step; s < i; s += 1) { const e = stepErrors(s); if (Object.keys(e).length) { setErrors(e); setStep(s); return undefined; } }
    return setStep(i);
  };

  const save = async (publish) => {
    // Drafts may be saved incomplete except for the fields the API requires.
    const required = publish ? checks : Object.fromEntries(Object.entries(checks).filter(([k]) => k !== 'skills'));
    if (Object.keys(required).length) {
      setErrors(required);
      const first = STEPS.findIndex((s) => s.fields.some((f) => required[f]));
      if (first >= 0) setStep(first);
      return toast.error('Some details are missing. Fix the highlighted fields.');
    }
    setSaving(publish ? 'publish' : 'draft');
    try {
      const payload = { ...form, publish: editing ? undefined : publish, removeAttachmentIds: removeIds };
      const job = editing ? await jobService.update(id, payload, files) : await jobService.create(payload, files);
      if (editing && publish && status === 'draft') await jobService.setStatus(job.id, 'open');
      if (!editing) localStorage.removeItem(DRAFT_KEY);
      toast.success(editing ? (publish && status === 'draft' ? 'Job published' : 'Changes saved') : publish ? 'Job published' : 'Draft saved');
      navigate(publish || editing ? `/jobs/${job.id}` : '/client/jobs?status=draft');
    } catch (err) {
      const fe = fieldErrors(err);
      setErrors(fe);
      const first = STEPS.findIndex((s) => s.fields.some((f) => fe[f]));
      if (first >= 0) setStep(first);
      toast.error(errorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  const discardDraft = () => { localStorage.removeItem(DRAFT_KEY); setForm(EMPTY); setRestored(false); setStep(0); setMaxReached(0); setErrors({}); };
  const current = STEPS[step].key;
  const keptExisting = existing.filter((a) => !removeIds.includes(a.id));
  const canPublish = !editing || status === 'draft';

  return (
    <>
      <AppHeader
        back={{ to: '/client/jobs', label: 'My jobs' }}
        title={editing ? 'Edit job' : 'Post a job'}
        subtitle={editing ? `Status: ${titleCase(status)}. Changes are visible to freelancers right away.` : 'Four short steps. Nothing is charged until you fund a milestone.'}
      />
      {restored && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          We restored the job you were writing earlier.
          <button type="button" onClick={discardDraft} className="font-semibold underline">Start over</button>
        </div>
      )}
      <Stepper step={step} onJump={jump} maxReached={maxReached} />

      <form onSubmit={(e) => { e.preventDefault(); if (step < STEPS.length - 1) next(); else save(canPublish); }} className="grid gap-6 xl:grid-cols-[1fr_300px]" noValidate>
        <div className="min-w-0 space-y-6">
          {current === 'basics' && (
            <Panel title="What do you need done?">
              <div className="space-y-5">
                <Input label="Job title" value={form.title} onChange={set('title')} error={errors.title} maxLength={200}
                  placeholder="e.g. Build a responsive e-commerce website in React" required hint={`${form.title.length}/200`} />
                <Select label="Category" value={form.categoryId} onChange={set('categoryId')} error={errors.categoryId} placeholder="Choose a category" options={categories.map((c) => ({ value: c.id, label: c.name }))} required />
                <fieldset>
                  <legend className="label">Experience level</legend>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {LEVELS.map((l) => (
                      <label key={l.value} className={`cursor-pointer rounded-lg border-2 px-3 py-2.5 transition ${form.experienceLevel === l.value ? 'border-navy-700 bg-navy-50' : 'border-slate-200 hover:border-slate-300'}`}>
                        <input type="radio" name="level" className="sr-only" checked={form.experienceLevel === l.value} onChange={() => setForm((f) => ({ ...f, experienceLevel: l.value }))} />
                        <span className="block text-sm font-semibold text-slate-900">{l.label}</span>
                        <span className="text-xs text-slate-500">{l.note}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
            </Panel>
          )}

          {current === 'details' && (
            <>
              <Panel title="Describe the work">
                <div className="space-y-5">
                  <Textarea label="Description" rows={10} value={form.description} onChange={set('description')} error={errors.description} required
                    placeholder={'What are you building and why?\nDeliverables:\n- …\nWhat "done" looks like: …'}
                    hint={`${form.description.trim().length} characters${form.description.trim().length < 50 ? ' · minimum 50' : ''}`} />
                  <SkillPicker label="Required skills" skills={skills.filter((s) => !form.categoryId || !s.category_id || String(s.category_id) === String(form.categoryId) || form.skills.includes(s.id))} value={form.skills} onChange={(v) => setForm((f) => ({ ...f, skills: v }))} error={errors.skills} max={15} required hint="Skills from the chosen category are shown first; type to search." />
                  <Textarea label="Additional requirements" rows={3} value={form.additionalRequirements} onChange={set('additionalRequirements')} placeholder="Tools, time zone, communication preferences, NDA…" />
                </div>
              </Panel>
              <Panel title="Attachments" description="Briefs, mockups or reference files (optional).">
                {keptExisting.length > 0 && (
                  <ul className="mb-3 space-y-1">
                    {keptExisting.map((a) => (
                      <li key={a.id} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-1.5 text-sm">
                        <a href={a.file_path} target="_blank" rel="noreferrer" className="link truncate">{a.file_name}</a>
                        <button type="button" onClick={() => setRemoveIds((r) => [...r, a.id])} className="text-slate-400 hover:text-rose-600" aria-label={`Remove ${a.file_name}`}><X className="h-4 w-4" /></button>
                      </li>
                    ))}
                  </ul>
                )}
                <FileInput label="" files={files} onChange={setFiles} max={Math.max(0, 5 - keptExisting.length)} />
              </Panel>
            </>
          )}

          {current === 'budget' && (
            <Panel title="Budget and timeline">
              <div className="space-y-5">
                <fieldset>
                  <legend className="label">How do you want to pay?</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[['fixed', 'Fixed price', 'Pay per milestone for a defined scope'], ['hourly', 'Hourly rate', 'Pay for time on ongoing work']].map(([v, l, n]) => (
                      <label key={v} className={`cursor-pointer rounded-lg border-2 px-3 py-2.5 ${form.budgetType === v ? 'border-navy-700 bg-navy-50' : 'border-slate-200 hover:border-slate-300'}`}>
                        <input type="radio" name="btype" className="sr-only" checked={form.budgetType === v} onChange={() => setForm((f) => ({ ...f, budgetType: v }))} />
                        <span className="block text-sm font-semibold">{l}</span><span className="text-xs text-slate-500">{n}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label={form.budgetType === 'hourly' ? 'Minimum rate (₹/hr)' : 'Minimum budget (₹)'} type="number" min="1" inputMode="decimal" value={form.budgetMin} onChange={set('budgetMin')} error={errors.budgetMin} required />
                  <Input label={form.budgetType === 'hourly' ? 'Maximum rate (₹/hr)' : 'Maximum budget (₹)'} type="number" min="1" inputMode="decimal" value={form.budgetMax} onChange={set('budgetMax')} error={errors.budgetMax} required />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Deadline (optional)" type="date" min={today()} value={form.deadline} onChange={set('deadline')} error={errors.deadline} />
                  <Input label="Expected delivery in days (optional)" type="number" min="1" max="365" value={form.deliveryDays} onChange={set('deliveryDays')} error={errors.deliveryDays} />
                </div>
              </div>
            </Panel>
          )}

          {current === 'review' && (
            <>
              <div className="flex items-center gap-2 text-sm text-slate-500"><Eye className="h-4 w-4" />Preview: this is what freelancers will see.</div>
              <Preview form={form} categories={categories} skills={skills} files={files} existing={keptExisting} />
              {Object.keys(checks).length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <p className="font-semibold">Before publishing</p>
                  <ul className="mt-1 list-disc pl-5">{Object.entries(checks).map(([k, v]) => <li key={k}>{titleCase(k.replace(/([A-Z])/g, ' $1'))}: {v}</li>)}</ul>
                </div>
              )}
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="ghost" icon={ArrowLeft} disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Back</Button>
            <div className="flex flex-wrap gap-2">
              {(canPublish || step < STEPS.length - 1) && <Button variant="secondary" loading={saving === 'draft'} onClick={() => save(false)}>{editing && status !== 'draft' ? 'Save changes' : 'Save draft'}</Button>}
              {step < STEPS.length - 1
                ? <Button type="submit">Continue<ArrowRight className="h-4 w-4" /></Button>
                : canPublish
                  ? <Button type="submit" variant="accent" icon={Send} loading={saving === 'publish'}>{editing ? 'Publish job' : 'Publish job'}</Button>
                  : <Button type="submit" variant="accent" loading={saving === 'publish'}>Save changes</Button>}
            </div>
          </div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <Panel title={<span className="inline-flex items-center gap-2"><Lightbulb className="h-4 w-4 text-amber-500" />Tips</span>}>
            <ul className="space-y-2 text-sm text-slate-600">{TIPS[current].map((t) => <li key={t}>{t}</li>)}</ul>
          </Panel>
          {current !== 'review' && (form.title || form.budgetMax) && (
            <Panel title="Summary" bodyClass="p-5 text-sm">
              <p className="font-medium text-slate-900">{form.title || 'Untitled job'}</p>
              {Number(form.budgetMax) > 0 && <p className="mt-1 text-emerald-700">{budgetLabel({ budget_type: form.budgetType, budget_min: form.budgetMin || 0, budget_max: form.budgetMax })}</p>}
              <p className="mt-1 text-slate-500">{form.skills.length} skill{form.skills.length === 1 ? '' : 's'} · {titleCase(form.experienceLevel)}</p>
            </Panel>
          )}
        </aside>
      </form>
    </>
  );
}
