import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Layers, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { resetCatalogCache } from '../../hooks/useCatalog.js';
import { adminService } from '../../services/adminService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { Input, Select, Textarea } from '../../components/ui/Field.jsx';
import DataTable, { sortRows } from '../../components/app/DataTable.jsx';
import { AppHeader, EmptyBlock, Kpi } from '../../components/app/Blocks.jsx';
import { FilterBar, FilterSelect, SearchBox, StatusTabs } from '../../components/app/Filters.jsx';
import { runAction } from '../../components/app/admin/shared.jsx';

/** Toggle switch for active/inactive rows. */
function Switch({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={(e) => { e.stopPropagation(); onChange(); }}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition focus:outline-none focus-visible:ring-4 focus-visible:ring-navy-100 ${on ? 'bg-emerald-600' : 'bg-slate-300'}`}>
      <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition ${on ? 'translate-x-4' : 'translate-x-0.5'}`} />
    </button>
  );
}

/** Categories and skills management (kind = 'categories' | 'skills'). */
export default function AdminCatalog({ kind }) {
  const isCat = kind === 'categories';
  const noun = isCat ? 'category' : 'skill';
  const confirm = useConfirm();
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' });
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const { data, loading, error, reload } = useFetch(() => (isCat ? adminService.categories() : adminService.skills()), [kind]);
  const { data: cats } = useFetch(() => adminService.categories(), [], { enabled: !isCat });
  // The same component serves /admin/categories and /admin/skills: reset filters when switching.
  useEffect(() => { setQ(''); setState(''); setCatFilter(''); setSort({ key: 'name', dir: 'asc' }); setEditing(null); }, [kind]);

  const all = data || [];
  const usage = (r) => (isCat ? Number(r.jobs) : Number(r.freelancers) + Number(r.jobs));
  const stats = {
    total: all.length,
    active: all.filter((r) => r.is_active).length,
    unused: all.filter((r) => usage(r) === 0).length,
  };
  const rows = useMemo(() => sortRows(
    all.filter((r) => (!q || r.name.toLowerCase().includes(q.toLowerCase()))
      && (state === '' || (state === 'active' ? r.is_active : state === 'inactive' ? !r.is_active : usage(r) === 0))
      && (!catFilter || String(r.category_id || '') === catFilter)),
    sort,
    { name: (r) => r.name.toLowerCase(), usage, category: (r) => r.category_name || '' },
  ), [data, q, state, catFilter, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  const afterChange = () => { resetCatalogCache(); reload(); };

  const payloadOf = (r, patch = {}) => (isCat
    ? { name: r.name, description: r.description || '', icon: r.icon || '', isActive: Boolean(r.is_active), ...patch }
    : { name: r.name, categoryId: r.category_id || null, isActive: Boolean(r.is_active), ...patch });

  const save = async () => {
    const errs = {};
    if ((editing.name || '').trim().length < 2) errs.name = 'Name must be at least 2 characters';
    if (isCat && (editing.description || '').length > 255) errs.description = 'Keep it under 255 characters';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const payload = isCat
        ? { name: editing.name.trim(), description: editing.description || '', icon: editing.icon || '', isActive: editing.isActive }
        : { name: editing.name.trim(), categoryId: editing.categoryId ? Number(editing.categoryId) : null, isActive: editing.isActive };
      await (isCat ? adminService.saveCategory(editing.id, payload) : adminService.saveSkill(editing.id, payload));
      toast.success(editing.id ? `${isCat ? 'Category' : 'Skill'} updated` : `${isCat ? 'Category' : 'Skill'} added`);
      setEditing(null);
      afterChange();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (r) => {
    if (r.is_active && usage(r) > 0) {
      const okGo = await confirm({
        title: `Deactivate "${r.name}"?`,
        message: isCat
          ? `It stays on ${r.jobs} existing job(s) but can't be chosen for new posts or used as a search filter.`
          : `It stays on ${r.freelancers} profile(s) and ${r.jobs} job(s) but can't be added to new ones.`,
        confirmLabel: 'Deactivate',
      });
      if (!okGo) return;
    }
    if (await runAction(() => (isCat ? adminService.saveCategory(r.id, payloadOf(r, { isActive: !r.is_active })) : adminService.saveSkill(r.id, payloadOf(r, { isActive: !r.is_active }))), r.is_active ? `"${r.name}" deactivated` : `"${r.name}" activated`)) afterChange();
  };

  const remove = async (r) => {
    if (usage(r) > 0) {
      await confirm({
        title: `"${r.name}" is in use`,
        message: isCat
          ? `${r.jobs} job(s) use this category, so it can't be deleted. Deactivate it to hide it from new job posts instead.`
          : `${r.freelancers} freelancer profile(s) and ${r.jobs} job(s) use this skill, so it can't be deleted. Deactivate it instead.`,
        confirmLabel: 'OK',
      });
      return;
    }
    if (!(await confirm({ title: `Delete "${r.name}"?`, message: `This permanently deletes the ${noun}. It isn't used anywhere, so nothing else changes.`, danger: true, confirmLabel: 'Delete' }))) return;
    if (await runAction(() => (isCat ? adminService.deleteCategory(r.id) : adminService.deleteSkill(r.id)), `"${r.name}" deleted`)) afterChange();
  };

  const open = (r) => {
    setErrors({});
    setEditing(r ? { id: r.id, name: r.name, description: r.description, icon: r.icon, categoryId: r.category_id || '', isActive: Boolean(r.is_active), usage: usage(r) } : { name: '', description: '', icon: '', categoryId: catFilter || '', isActive: true });
  };

  const columns = [
    {
      key: 'name', header: 'Name', sortable: true,
      render: (r) => (
        <div className="min-w-0 max-w-[320px]">
          <p className={`font-medium ${r.is_active ? 'text-slate-900' : 'text-slate-400'}`}>{r.name}</p>
          {isCat && r.description && <p className="truncate text-xs text-slate-500">{r.description}</p>}
        </div>
      ),
    },
    ...(isCat ? [
      { key: 'jobs', header: 'Jobs', align: 'right', render: (r) => <span>{r.jobs}{Number(r.open_jobs) ? <span className="text-xs text-slate-400"> ({r.open_jobs} open)</span> : null}</span> },
      { key: 'skills', header: 'Skills', align: 'right', hideBelow: 'sm' },
    ] : [
      { key: 'category', header: 'Category', sortable: true, hideBelow: 'sm', render: (r) => r.category_name || <span className="text-slate-400">None</span> },
      { key: 'freelancers', header: 'Freelancers', align: 'right', hideBelow: 'md' },
      { key: 'jobs', header: 'Jobs', align: 'right', hideBelow: 'md' },
    ]),
    { key: 'usage', header: 'Usage', sortable: true, align: 'right', render: (r) => (usage(r) ? usage(r) : <Badge>Unused</Badge>) },
    { key: 'active', header: 'Active', render: (r) => <Switch on={Boolean(r.is_active)} onChange={() => toggle(r)} label={`${r.is_active ? 'Deactivate' : 'Activate'} ${r.name}`} /> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'right',
      render: (r) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={() => open(r)} aria-label={`Edit ${r.name}`}><Pencil className="h-4 w-4" /></button>
          <button type="button" className={`rounded p-1.5 ${usage(r) ? 'text-slate-300 hover:bg-slate-50' : 'text-slate-400 hover:bg-red-50 hover:text-red-600'}`} onClick={() => remove(r)} aria-label={`Delete ${r.name}`} title={usage(r) ? 'In use — deactivate instead' : 'Delete'}><Trash2 className="h-4 w-4" /></button>
        </div>
      ),
    },
  ];

  return (
    <>
      <AppHeader title={isCat ? 'Job categories' : 'Skills'} subtitle={isCat ? 'Categories organise job posts, search filters and reports.' : 'Skills freelancers list on profiles and clients require on jobs.'}
        actions={<Button icon={Plus} onClick={() => open(null)}>Add {noun}</Button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Kpi label={isCat ? 'Categories' : 'Skills'} value={loading && !data ? '…' : stats.total} icon={isCat ? Layers : Tags} />
        <Kpi label="Active" value={loading && !data ? '…' : stats.active} hint={`${stats.total - stats.active} inactive`} tone="green" />
        <Kpi label="Not used anywhere" value={loading && !data ? '…' : stats.unused} hint="Safe to delete" tone="slate" />
      </div>
      <div className="card overflow-hidden">
        <FilterBar right={<span className="text-xs text-slate-500">{rows.length} shown</span>}>
          <SearchBox value={q} onChange={setQ} placeholder={`Search ${isCat ? 'categories' : 'skills'}`} delay={150} />
          {!isCat && (
            <FilterSelect label="Category" value={catFilter} onChange={setCatFilter} className="w-52"
              options={[{ value: '', label: 'All categories' }, ...(cats || []).map((c) => ({ value: String(c.id), label: c.name }))]} />
          )}
          <StatusTabs value={state} onChange={setState} tabs={[
            { value: '', label: 'All', count: stats.total }, { value: 'active', label: 'Active', count: stats.active },
            { value: 'inactive', label: 'Inactive', count: stats.total - stats.active }, { value: 'unused', label: 'Unused', count: stats.unused },
          ]} />
        </FilterBar>
        <DataTable
          columns={columns} rows={rows} loading={loading} error={error} onRetry={reload}
          sort={sort} onSort={setSort} onRowClick={open}
          empty={<EmptyBlock icon={isCat ? Layers : Tags} title={`No ${isCat ? 'categories' : 'skills'} found`} message={q ? 'Try a different search.' : `Add the first ${noun} to get started.`} action={<Button size="sm" icon={Plus} onClick={() => open(null)}>Add {noun}</Button>} />}
        />
      </div>

      {editing && (
        <Modal open onClose={() => setEditing(null)} title={`${editing.id ? 'Edit' : 'Add'} ${noun}`}
          footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button loading={saving} onClick={save}>{editing.id ? 'Save changes' : `Add ${noun}`}</Button></>}>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
            <Input label="Name" value={editing.name} autoFocus onChange={(e) => setEditing({ ...editing, name: e.target.value })} error={errors.name} required maxLength={100} />
            {isCat ? (
              <>
                <Textarea label="Description" rows={3} value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} error={errors.description} hint={`${(editing.description || '').length}/255 · shown on the browse page`} />
                <Input label="Icon name" value={editing.icon || ''} onChange={(e) => setEditing({ ...editing, icon: e.target.value })} placeholder="code, palette, pen-tool" hint="A lucide icon name used on category tiles." />
              </>
            ) : (
              <Select label="Category" value={editing.categoryId} onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })} placeholder="No category" options={(cats || []).map((c) => ({ value: c.id, label: c.name }))} />
            )}
            <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm">
              <input type="checkbox" className="mt-0.5 rounded border-slate-300" checked={editing.isActive} onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })} />
              <span><span className="font-medium text-slate-800">Active</span><span className="block text-xs text-slate-500">Inactive {isCat ? 'categories' : 'skills'} stay on existing records but can&apos;t be picked for new ones.</span></span>
            </label>
            {editing.id && editing.usage > 0 && <p className="text-xs text-slate-500">Renaming updates every profile and job that uses it ({editing.usage}).</p>}
            <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
          </form>
        </Modal>
      )}
    </>
  );
}
