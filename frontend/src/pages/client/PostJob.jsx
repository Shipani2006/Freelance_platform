import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import useCatalog from '../../hooks/useCatalog.js';
import { jobService } from '../../services/jobService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input, Select, Textarea } from '../../components/ui/Field.jsx';
import FileInput from '../../components/ui/FileInput.jsx';
import SkillPicker from '../../components/common/SkillPicker.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';

const EMPTY = {
  title: '', description: '', categoryId: '', skills: [], experienceLevel: 'intermediate', budgetType: 'fixed',
  budgetMin: '', budgetMax: '', deadline: '', deliveryDays: '', additionalRequirements: '',
};

export default function PostJob() {
  const { id } = useParams();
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
  const [loading, setLoading] = useState(editing);

  useEffect(() => {
    if (!editing) return;
    jobService.get(id).then((j) => {
      if (!j.isOwner) { toast.error('You can only edit your own jobs'); navigate('/client/jobs'); return; }
      setForm({
        title: j.title, description: j.description, categoryId: j.category_id || '', skills: j.skills.map((s) => s.id),
        experienceLevel: j.experience_level, budgetType: j.budget_type, budgetMin: j.budget_min, budgetMax: j.budget_max,
        deadline: j.deadline || '', deliveryDays: j.delivery_days || '', additionalRequirements: j.additional_requirements || '',
      });
      setExisting(j.attachments);
      setStatus(j.status);
    }).catch((err) => toast.error(errorMessage(err))).finally(() => setLoading(false));
  }, [editing, id, navigate]);

  if (loading) return <PageLoader />;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = (publish) => {
    const e = {};
    if (form.title.trim().length < 10) e.title = 'Title must be at least 10 characters';
    if (form.description.trim().length < 50) e.description = 'Describe the job in at least 50 characters';
    if (!form.categoryId) e.categoryId = 'Choose a category';
    if (publish && !form.skills.length) e.skills = 'Select at least one skill';
    if (!(Number(form.budgetMin) > 0)) e.budgetMin = 'Enter a minimum budget';
    if (!(Number(form.budgetMax) > 0)) e.budgetMax = 'Enter a maximum budget';
    else if (Number(form.budgetMax) < Number(form.budgetMin)) e.budgetMax = 'Must be ≥ minimum budget';
    if (form.deadline && form.deadline < new Date().toISOString().slice(0, 10)) e.deadline = 'Deadline cannot be in the past';
    if (form.deliveryDays && !(Number(form.deliveryDays) >= 1 && Number(form.deliveryDays) <= 365)) e.deliveryDays = '1-365 days';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const save = async (publish) => {
    if (!validate(publish)) return toast.error('Please fix the highlighted fields');
    setSaving(publish ? 'publish' : 'draft');
    try {
      const payload = { ...form, publish: editing ? undefined : publish, removeAttachmentIds: removeIds };
      const job = editing ? await jobService.update(id, payload, files) : await jobService.create(payload, files);
      if (editing && publish && status === 'draft') await jobService.setStatus(job.id, 'open');
      toast.success(editing ? 'Job updated' : publish ? 'Job published!' : 'Draft saved');
      navigate(`/jobs/${job.id}`);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  return (
    <>
      <PageHeader title={editing ? 'Edit job' : 'Post a job'} subtitle="Clear, detailed job posts attract better proposals." />
      <form onSubmit={(e) => { e.preventDefault(); save(true); }} className="grid gap-6 xl:grid-cols-[1fr_320px]" noValidate>
        <div className="space-y-6">
          <Card title="Job details">
            <div className="space-y-4">
              <Input label="Job title" value={form.title} onChange={set('title')} error={errors.title} placeholder="e.g. Build a responsive e-commerce website" required />
              <Textarea label="Job description" rows={8} value={form.description} onChange={set('description')} error={errors.description} hint={`${form.description.length} characters · describe deliverables, scope and expectations`} required />
              <div className="grid gap-4 sm:grid-cols-2">
                <Select label="Category" value={form.categoryId} onChange={set('categoryId')} error={errors.categoryId} placeholder="Choose a category" options={categories.map((c) => ({ value: c.id, label: c.name }))} required />
                <Select label="Experience level" value={form.experienceLevel} onChange={set('experienceLevel')} options={[{ value: 'entry', label: 'Entry level' }, { value: 'intermediate', label: 'Intermediate' }, { value: 'expert', label: 'Expert' }]} required />
              </div>
              <SkillPicker label="Required skills" skills={skills} value={form.skills} onChange={(v) => setForm((f) => ({ ...f, skills: v }))} error={errors.skills} max={15} required />
              <Textarea label="Additional requirements" rows={3} value={form.additionalRequirements} onChange={set('additionalRequirements')} placeholder="Tools, communication preferences, time zone..." />
            </div>
          </Card>
          <Card title="Attachments">
            {existing.filter((a) => !removeIds.includes(a.id)).length > 0 && (
              <ul className="mb-3 space-y-1">
                {existing.filter((a) => !removeIds.includes(a.id)).map((a) => (
                  <li key={a.id} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-1.5 text-sm">
                    <a href={a.file_path} target="_blank" rel="noreferrer" className="link truncate">{a.file_name}</a>
                    <button type="button" onClick={() => setRemoveIds((r) => [...r, a.id])} className="text-slate-400 hover:text-red-600" aria-label="Remove attachment"><X className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            )}
            <FileInput label="" files={files} onChange={setFiles} max={5} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Budget & timeline">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {[['fixed', 'Fixed price'], ['hourly', 'Hourly']].map(([v, l]) => (
                  <button key={v} type="button" onClick={() => setForm((f) => ({ ...f, budgetType: v }))} className={`rounded-lg border-2 px-3 py-2 text-sm font-medium ${form.budgetType === v ? 'border-accent-500 bg-accent-50 text-accent-700' : 'border-slate-200 text-slate-600'}`}>{l}</button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label={`Min ${form.budgetType === 'hourly' ? '(/hr)' : 'budget'}`} type="number" min="1" value={form.budgetMin} onChange={set('budgetMin')} error={errors.budgetMin} required />
                <Input label={`Max ${form.budgetType === 'hourly' ? '(/hr)' : 'budget'}`} type="number" min="1" value={form.budgetMax} onChange={set('budgetMax')} error={errors.budgetMax} required />
              </div>
              <Input label="Project deadline" type="date" min={new Date().toISOString().slice(0, 10)} value={form.deadline} onChange={set('deadline')} error={errors.deadline} />
              <Input label="Expected delivery (days)" type="number" min="1" max="365" value={form.deliveryDays} onChange={set('deliveryDays')} error={errors.deliveryDays} />
            </div>
          </Card>
          <div className="card space-y-2 p-5">
            {(!editing || status === 'draft') && <Button type="submit" variant="accent" className="w-full" loading={saving === 'publish'}>{editing ? 'Save & publish' : 'Publish job'}</Button>}
            {editing && status !== 'draft' && <Button type="button" className="w-full" loading={saving === 'draft'} onClick={() => save(false)}>Save changes</Button>}
            {(!editing || status === 'draft') && <Button type="button" variant="secondary" className="w-full" loading={saving === 'draft'} onClick={() => save(false)}>Save as draft</Button>}
            <Button type="button" variant="ghost" className="w-full" onClick={() => navigate(-1)}>Cancel</Button>
          </div>
        </div>
      </form>
    </>
  );
}
