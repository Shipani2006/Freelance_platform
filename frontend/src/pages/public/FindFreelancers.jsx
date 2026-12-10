import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, Users } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useCatalog from '../../hooks/useCatalog.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { profileService } from '../../services/profileService.js';
import FreelancerCard from '../../components/common/FreelancerCard.jsx';
import SkillPicker from '../../components/common/SkillPicker.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { Input, Select } from '../../components/ui/Field.jsx';
import Button from '../../components/ui/Button.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';

const SORTS = [
  { value: 'rating', label: 'Top rated' }, { value: 'projects', label: 'Most projects' }, { value: 'rate_low', label: 'Lowest rate' },
  { value: 'rate_high', label: 'Highest rate' }, { value: 'newest', label: 'Newest' },
];

export default function FindFreelancers() {
  const { categories, skills } = useCatalog();
  const [params, setParams, clear] = useQueryParams();
  const [q, setQ] = useState(params.q || '');
  const [showFilters, setShowFilters] = useState(false);
  const skillIds = params.skills ? params.skills.split(',').map(Number) : [];
  useEffect(() => { setQ(params.q || ''); }, [params.q]);

  const { data, meta, loading, error, reload } = useFetch(() => profileService.searchFreelancers({ ...params, limit: 12 }), [JSON.stringify(params)]);

  return (
    <div className="container-page py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Find freelancers</h1>
        <p className="mt-1 text-slate-500">Discover skilled professionals by skill, rate, rating and availability.</p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); setParams({ q: q.trim() }); }} className="mb-6 flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search by name, title or keyword" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button type="submit">Search</Button>
        <Button variant="secondary" className="lg:hidden" icon={SlidersHorizontal} onClick={() => setShowFilters((s) => !s)}>Filters</Button>
      </form>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className={`${showFilters ? 'block' : 'hidden'} card h-fit space-y-4 p-5 lg:block`}>
          <Select label="Category" value={params.categoryId || ''} onChange={(e) => setParams({ categoryId: e.target.value })} placeholder="All categories" options={categories.map((c) => ({ value: c.id, label: c.name }))} />
          <SkillPicker label="Skills" skills={skills} value={skillIds} onChange={(v) => setParams({ skills: v })} max={10} />
          <div className="grid grid-cols-2 gap-2">
            <Input label="Min rate/hr" type="number" min="0" value={params.minRate || ''} onChange={(e) => setParams({ minRate: e.target.value })} />
            <Input label="Max rate/hr" type="number" min="0" value={params.maxRate || ''} onChange={(e) => setParams({ maxRate: e.target.value })} />
          </div>
          <Select label="Minimum rating" value={params.minRating || ''} onChange={(e) => setParams({ minRating: e.target.value })} placeholder="Any" options={[4.5, 4, 3].map((v) => ({ value: v, label: `${v}+ stars` }))} />
          <Select label="Experience" value={params.experience || ''} onChange={(e) => setParams({ experience: e.target.value })} placeholder="Any" options={[{ value: 'entry', label: 'Entry' }, { value: 'intermediate', label: 'Intermediate' }, { value: 'expert', label: 'Expert' }]} />
          <Select label="Completed projects" value={params.minProjects || ''} onChange={(e) => setParams({ minProjects: e.target.value })} placeholder="Any" options={[1, 5, 10].map((v) => ({ value: v, label: `${v}+ projects` }))} />
          <Select label="Availability" value={params.availability || ''} onChange={(e) => setParams({ availability: e.target.value })} placeholder="Any" options={[{ value: 'available', label: 'Available now' }, { value: 'busy', label: 'Busy' }]} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="rounded" checked={params.verified === 'true'} onChange={(e) => setParams({ verified: e.target.checked ? 'true' : '' })} /> Verified only</label>
          <Button variant="secondary" className="w-full" onClick={() => { clear(); setQ(''); }}>Clear filters</Button>
        </aside>
        <div>
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-slate-500">{meta ? `${meta.total} freelancer${meta.total === 1 ? '' : 's'}` : ''}</p>
            <select className="input w-auto" value={params.sort || 'rating'} onChange={(e) => setParams({ sort: e.target.value })} aria-label="Sort freelancers">
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          {loading && !data ? <PageLoader /> : error ? <div className="card"><ErrorState message={error} onRetry={reload} /></div> : !data?.length ? (
            <div className="card"><EmptyState icon={Users} title="No freelancers found" message="Try different skills or remove some filters." action={<Button variant="secondary" onClick={clear}>Clear filters</Button>} /></div>
          ) : (
            <>
              <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>{data.map((f) => <FreelancerCard key={f.id} f={f} />)}</div>
              <div className="card mt-4"><Pagination meta={meta} onChange={(p) => setParams({ page: p })} /></div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
