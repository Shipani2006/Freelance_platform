import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, Briefcase } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useCatalog from '../../hooks/useCatalog.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { jobService } from '../../services/jobService.js';
import JobCard from '../../components/common/JobCard.jsx';
import SkillPicker from '../../components/common/SkillPicker.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { Input, Select } from '../../components/ui/Field.jsx';
import Button from '../../components/ui/Button.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';

const SORTS = [
  { value: 'newest', label: 'Newest first' }, { value: 'budget_high', label: 'Highest budget' }, { value: 'budget_low', label: 'Lowest budget' },
  { value: 'deadline', label: 'Deadline soonest' }, { value: 'fewest_proposals', label: 'Fewest proposals' },
];

export default function BrowseJobs() {
  const { categories, skills } = useCatalog();
  const [params, setParams, clear] = useQueryParams();
  const [q, setQ] = useState(params.q || '');
  const [showFilters, setShowFilters] = useState(false);
  const skillIds = params.skills ? params.skills.split(',').map(Number) : [];

  useEffect(() => { setQ(params.q || ''); }, [params.q]);

  const { data, meta, loading, error, reload } = useFetch(() => jobService.search({ ...params, limit: 10 }), [JSON.stringify(params)]);

  const filters = (
    <div className="space-y-4">
      <Select label="Category" value={params.categoryId || ''} onChange={(e) => setParams({ categoryId: e.target.value })} placeholder="All categories"
        options={categories.map((c) => ({ value: c.id, label: c.name }))} />
      <SkillPicker label="Required skills" skills={skills} value={skillIds} onChange={(v) => setParams({ skills: v })} max={10} />
      <Select label="Project type" value={params.budgetType || ''} onChange={(e) => setParams({ budgetType: e.target.value })} placeholder="Any"
        options={[{ value: 'fixed', label: 'Fixed price' }, { value: 'hourly', label: 'Hourly' }]} />
      <div className="grid grid-cols-2 gap-2">
        <Input label="Min budget" type="number" min="0" value={params.budgetMin || ''} onChange={(e) => setParams({ budgetMin: e.target.value })} />
        <Input label="Max budget" type="number" min="0" value={params.budgetMax || ''} onChange={(e) => setParams({ budgetMax: e.target.value })} />
      </div>
      <Select label="Experience level" value={params.experience || ''} onChange={(e) => setParams({ experience: e.target.value })} placeholder="Any"
        options={[{ value: 'entry', label: 'Entry' }, { value: 'intermediate', label: 'Intermediate' }, { value: 'expert', label: 'Expert' }]} />
      <Input label="Deadline before" type="date" value={params.deadlineBefore || ''} onChange={(e) => setParams({ deadlineBefore: e.target.value })} />
      <Select label="Posted within" value={params.postedWithin || ''} onChange={(e) => setParams({ postedWithin: e.target.value })} placeholder="Any time"
        options={[{ value: 1, label: 'Last 24 hours' }, { value: 3, label: 'Last 3 days' }, { value: 7, label: 'Last 7 days' }, { value: 30, label: 'Last 30 days' }]} />
      <Button variant="secondary" className="w-full" onClick={() => { clear(); setQ(''); }}>Clear filters</Button>
    </div>
  );

  return (
    <div className="container-page py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Find work</h1>
        <p className="mt-1 text-slate-500">Browse open projects and send a proposal.</p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); setParams({ q: q.trim() }); }} className="mb-6 flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search by title or keyword" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button type="submit">Search</Button>
        <Button variant="secondary" className="lg:hidden" icon={SlidersHorizontal} onClick={() => setShowFilters((s) => !s)}>Filters</Button>
      </form>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className={`${showFilters ? 'block' : 'hidden'} card h-fit p-5 lg:block`}>{filters}</aside>
        <div>
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-slate-500">{meta ? `${meta.total} job${meta.total === 1 ? '' : 's'} found` : ''}</p>
            <select className="input w-auto" value={params.sort || 'newest'} onChange={(e) => setParams({ sort: e.target.value })} aria-label="Sort jobs">
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          {loading && !data ? <PageLoader /> : error ? <div className="card"><ErrorState message={error} onRetry={reload} /></div> : !data?.length ? (
            <div className="card"><EmptyState icon={Briefcase} title="No jobs match your filters" message="Try removing some filters or searching for a different keyword." action={<Button variant="secondary" onClick={clear}>Clear filters</Button>} /></div>
          ) : (
            <div className={`space-y-4 ${loading ? 'opacity-60' : ''}`}>
              {data.map((j) => <JobCard key={j.id} job={j} />)}
              <div className="card"><Pagination meta={meta} onChange={(p) => setParams({ page: p })} /></div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
