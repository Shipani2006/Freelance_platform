import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Briefcase, GraduationCap, Award, ExternalLink } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { profileService } from '../../services/profileService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import FileInput from '../../components/ui/FileInput.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { AppHeader, ErrorBlock, Panel } from '../../components/app/Blocks.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import { date } from '../../utils/format.js';

const KINDS = {
  portfolio: {
    title: 'Portfolio project', icon: Briefcase,
    empty: { title: '', description: '', projectUrl: '' },
    fromRow: (r) => ({ title: r.title, description: r.description || '', projectUrl: r.project_url || '' }),
    fields: [['title', 'Project title', 'text', true], ['description', 'Description', 'textarea'], ['projectUrl', 'Project URL', 'url']],
    validate: (f) => ({ ...(f.title.trim().length < 2 && { title: 'Title is required' }), ...(f.projectUrl && !/^https?:\/\//.test(f.projectUrl) && { projectUrl: 'Start with http(s)://' }) }),
    create: (f, file) => profileService.addPortfolio(f, file), update: (id, f, file) => profileService.updatePortfolio(id, f, file), remove: profileService.deletePortfolio,
  },
  education: {
    title: 'Education', icon: GraduationCap,
    empty: { institution: '', degree: '', fieldOfStudy: '', startYear: '', endYear: '' },
    fromRow: (r) => ({ institution: r.institution, degree: r.degree, fieldOfStudy: r.field_of_study || '', startYear: r.start_year || '', endYear: r.end_year || '' }),
    fields: [['institution', 'Institution', 'text', true], ['degree', 'Degree', 'text', true], ['fieldOfStudy', 'Field of study', 'text'], ['startYear', 'Start year', 'number'], ['endYear', 'End year', 'number']],
    validate: (f) => ({
      ...(f.institution.trim().length < 2 && { institution: 'Required' }), ...(f.degree.trim().length < 2 && { degree: 'Required' }),
      ...(f.startYear && f.endYear && Number(f.endYear) < Number(f.startYear) && { endYear: 'Must be after start year' }),
    }),
    create: profileService.addEducation, update: profileService.updateEducation, remove: profileService.deleteEducation,
  },
  certifications: {
    title: 'Certification', icon: Award,
    empty: { name: '', issuer: '', issueDate: '', credentialUrl: '' },
    fromRow: (r) => ({ name: r.name, issuer: r.issuer || '', issueDate: r.issue_date || '', credentialUrl: r.credential_url || '' }),
    fields: [['name', 'Certificate name', 'text', true], ['issuer', 'Issuing organisation', 'text'], ['issueDate', 'Issue date', 'date'], ['credentialUrl', 'Credential URL', 'url']],
    validate: (f) => ({ ...(f.name.trim().length < 2 && { name: 'Required' }), ...(f.credentialUrl && !/^https?:\/\//.test(f.credentialUrl) && { credentialUrl: 'Start with http(s)://' }) }),
    create: profileService.addCertification, update: profileService.updateCertification, remove: profileService.deleteCertification,
  },
};

function ItemModal({ kind, item, onClose, onSaved }) {
  const cfg = KINDS[kind];
  const [form, setForm] = useState(item ? cfg.fromRow(item) : cfg.empty);
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(item?.image_url || null);
  useEffect(() => {
    if (!files[0]) { setPreview(item?.image_url || null); return undefined; }
    const url = URL.createObjectURL(files[0]);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [files, item]);

  const save = async () => {
    const errs = cfg.validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      if (item) await cfg.update(item.id, form, files[0]); else await cfg.create(form, files[0]);
      toast.success(`${cfg.title} saved`);
      onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={`${item ? 'Edit' : 'Add'} ${cfg.title.toLowerCase()}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={saving} onClick={save}>Save</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        {cfg.fields.map(([k, label, type, required]) => (type === 'textarea'
          ? <Textarea key={k} className="sm:col-span-2" label={label} rows={4} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} error={errors[k]} />
          : <Input key={k} className={['title', 'name', 'institution', 'projectUrl', 'credentialUrl'].includes(k) ? 'sm:col-span-2' : ''} label={label} type={type} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} error={errors[k]} required={required} />))}
        {kind === 'portfolio' && preview && <img src={preview} alt="Cover preview" className="h-40 w-full rounded-lg object-cover sm:col-span-2" />}
        {kind === 'portfolio' && <div className="sm:col-span-2"><FileInput label="Cover image" files={files} onChange={setFiles} multiple={false} max={1} accept="image/*" hint="JPG, PNG or WEBP, max 5 MB" /></div>}
      </div>
    </Modal>
  );
}

function Section({ kind, rows, onEdit, onAdd, onDelete, render }) {
  const cfg = KINDS[kind];
  return (
    <Card title={cfg.title === 'Portfolio project' ? 'Portfolio' : cfg.title === 'Certification' ? 'Certifications' : cfg.title} action={<Button size="sm" variant="secondary" icon={Plus} onClick={onAdd}>Add</Button>}>
      {rows.length ? (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">{render(r)}</div>
              <div className="flex shrink-0 gap-1">
                <button type="button" className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={() => onEdit(r)} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                <button type="button" className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => onDelete(r)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      ) : <EmptyState icon={cfg.icon} title={`No ${cfg.title.toLowerCase()} added`} action={<Button size="sm" onClick={onAdd}>Add {cfg.title.toLowerCase()}</Button>} />}
    </Card>
  );
}

export default function Portfolio() {
  const confirm = useConfirm();
  const [params] = useSearchParams();
  const { data, loading, error, reload } = useFetch(() => profileService.myFreelancer(), []);
  const [modal, setModal] = useState(null);

  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;
  if (loading && !data) return <PageSkeleton kpis={0} />;

  const del = async (kind, row) => {
    if (!(await confirm({ title: `Delete "${row.title || row.name || row.degree}"?`, message: 'It is removed from your public profile.', danger: true, confirmLabel: 'Delete' }))) return;
    try { await KINDS[kind].remove(row.id); toast.success(`${KINDS[kind].title} deleted`); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };
  const props = (kind) => ({ kind, onAdd: () => setModal({ kind }), onEdit: (item) => setModal({ kind, item }), onDelete: (r) => del(kind, r) });

  return (
    <>
      <AppHeader
        title="Portfolio & credentials"
        subtitle={params.get('setup') ? 'Last step: add a project or two so clients can see your work. You can skip and come back later.' : `${data.portfolio.length} project${data.portfolio.length === 1 ? '' : 's'} · ${data.education.length} education · ${data.certifications.length} certification${data.certifications.length === 1 ? '' : 's'}`}
        actions={<>
          <Button to={`/freelancers/${data.id}`} variant="secondary" icon={ExternalLink}>View public profile</Button>
          {params.get('setup') && <Button to="/freelancer/dashboard" variant="accent">Finish setup</Button>}
        </>}
      />
      <div className="space-y-6">
        <Panel title="Portfolio" description="Projects with a cover image get noticed first." action={<Button size="sm" variant="secondary" icon={Plus} onClick={() => setModal({ kind: 'portfolio' })}>Add project</Button>}>
          {data.portfolio.length ? (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {data.portfolio.map((p) => (
                <li key={p.id} className="group overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {p.image_url ? <img src={p.image_url} alt="" className="h-40 w-full object-cover" /> : <div className="flex h-40 items-center justify-center bg-slate-50"><Briefcase className="h-8 w-8 text-slate-300" /></div>}
                  <div className="p-4">
                    <p className="font-semibold text-slate-900">{p.title}</p>
                    {p.description && <p className="mt-1 line-clamp-3 text-sm text-slate-600">{p.description}</p>}
                    {p.project_url && <a href={p.project_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex max-w-full items-center gap-1 truncate text-xs link">{p.project_url.replace(/^https?:\/\//, '')}<ExternalLink className="h-3 w-3 shrink-0" /></a>}
                    <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                      <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setModal({ kind: 'portfolio', item: p })}>Edit</Button>
                      <Button size="sm" variant="ghost" icon={Trash2} className="text-rose-600" onClick={() => del('portfolio', p)}>Delete</Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={Briefcase} title="No projects yet" message="Add work you're proud of: a screenshot, a short description and a link." action={<Button size="sm" icon={Plus} onClick={() => setModal({ kind: 'portfolio' })}>Add your first project</Button>} />}
        </Panel>
        <div className="grid gap-6 lg:grid-cols-2">
          <Section {...props('education')} rows={data.education} render={(e) => (<><p className="font-medium">{e.degree}{e.field_of_study ? `, ${e.field_of_study}` : ''}</p><p className="text-sm text-slate-500">{e.institution}{e.start_year ? ` · ${e.start_year}–${e.end_year || 'present'}` : ''}</p></>)} />
          <Section {...props('certifications')} rows={data.certifications} render={(c) => (<><p className="font-medium">{c.name}</p><p className="text-sm text-slate-500">{[c.issuer, c.issue_date && date(c.issue_date)].filter(Boolean).join(' · ')}</p></>)} />
        </div>
      </div>
      {modal && <ItemModal kind={modal.kind} item={modal.item} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
    </>
  );
}
