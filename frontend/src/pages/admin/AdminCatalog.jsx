import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Layers } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { adminService } from '../../services/adminService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { Input, Select } from '../../components/ui/Field.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';

/** Categories and skills management (kind = 'categories' | 'skills'). */
export default function AdminCatalog({ kind }) {
  const isCat = kind === 'categories';
  const confirm = useConfirm();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const { data, loading, error, reload } = useFetch(() => (isCat ? adminService.categories() : adminService.skills()), [kind]);
  const { data: cats } = useFetch(() => adminService.categories(), [], { enabled: !isCat });

  const save = async () => {
    if ((editing.name || '').trim().length < 2) return setErrors({ name: 'Name must be at least 2 characters' });
    setSaving(true);
    try {
      const payload = isCat ? { name: editing.name, description: editing.description || '', icon: editing.icon || '', isActive: editing.isActive } : { name: editing.name, categoryId: editing.categoryId ? Number(editing.categoryId) : null, isActive: editing.isActive };
      await (isCat ? adminService.saveCategory(editing.id, payload) : adminService.saveSkill(editing.id, payload));
      toast.success('Saved'); setEditing(null); reload();
    } catch (err) { setErrors(fieldErrors(err)); toast.error(errorMessage(err)); } finally { setSaving(false); }
    return null;
  };
  const toggle = async (row) => {
    try {
      const payload = isCat ? { name: row.name, description: row.description || '', icon: row.icon || '', isActive: !row.is_active } : { name: row.name, categoryId: row.category_id, isActive: !row.is_active };
      await (isCat ? adminService.saveCategory(row.id, payload) : adminService.saveSkill(row.id, payload));
      toast.success(row.is_active ? 'Deactivated' : 'Activated'); reload();
    } catch (err) { toast.error(errorMessage(err)); }
  };
  const remove = async (row) => {
    if (!(await confirm({ title: `Delete "${row.name}"?`, message: 'Only unused items can be deleted.', danger: true, confirmLabel: 'Delete' }))) return;
    try { await (isCat ? adminService.deleteCategory(row.id) : adminService.deleteSkill(row.id)); toast.success('Deleted'); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };

  const rows = (data || []).filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()));
  const open = (r) => { setErrors({}); setEditing(r ? { id: r.id, name: r.name, description: r.description, icon: r.icon, categoryId: r.category_id || '', isActive: Boolean(r.is_active) } : { name: '', isActive: true }); };

  return (
    <>
      <PageHeader title={isCat ? 'Job categories' : 'Skills'} subtitle={isCat ? 'Categories used for job posts and search.' : 'Skills freelancers list and jobs require.'}
        actions={<Button icon={Plus} onClick={() => open(null)}>Add {isCat ? 'category' : 'skill'}</Button>} />
      <input className="input mb-4 w-64" placeholder="Filter by name" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="card overflow-hidden">
        {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !rows.length ? <EmptyState icon={Layers} title="Nothing found" /> : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Name</th>{isCat ? <><th>Description</th><th>Jobs</th><th>Skills</th></> : <><th>Category</th><th>Freelancers</th><th>Jobs</th></>}<th>Status</th><th /></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="font-medium">{r.name}</td>
                    {isCat ? <><td className="max-w-xs truncate">{r.description}</td><td>{r.jobs}</td><td>{r.skills}</td></> : <><td>{r.category_name || '—'}</td><td>{r.freelancers}</td><td>{r.jobs}</td></>}
                    <td><Badge tone={r.is_active ? 'green' : 'gray'}>{r.is_active ? 'Active' : 'Inactive'}</Badge></td>
                    <td className="text-right"><div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => toggle(r)}>{r.is_active ? 'Deactivate' : 'Activate'}</Button>
                      <button type="button" className="rounded p-1.5 text-slate-400 hover:bg-slate-100" onClick={() => open(r)} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                      <button type="button" className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => remove(r)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {editing && (
        <Modal open onClose={() => setEditing(null)} title={`${editing.id ? 'Edit' : 'Add'} ${isCat ? 'category' : 'skill'}`} footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button loading={saving} onClick={save}>Save</Button></>}>
          <div className="space-y-4">
            <Input label="Name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} error={errors.name} required />
            {isCat ? (
              <>
                <Input label="Description" value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
                <Input label="Icon (lucide name)" value={editing.icon || ''} onChange={(e) => setEditing({ ...editing, icon: e.target.value })} placeholder="code, palette, pen-tool…" />
              </>
            ) : (
              <Select label="Category" value={editing.categoryId} onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })} placeholder="No category" options={(cats || []).map((c) => ({ value: c.id, label: c.name }))} />
            )}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.isActive} onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })} />Active</label>
          </div>
        </Modal>
      )}
    </>
  );
}
