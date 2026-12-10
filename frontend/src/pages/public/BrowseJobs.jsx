import { useEffect, useMemo, useState } from 'react';
import { Briefcase } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useCatalog from '../../hooks/useCatalog.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { jobService } from '../../services/jobService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import JobCard from '../../components/common/JobCard.jsx';
import SkillPicker from '../../components/common/SkillPicker.jsx';
import { ActiveFilters, FilterDrawer, FilterSection, RadioList, RangeInputs, SearchBar, Segmented } from '../../components/common/Filters.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Button from '../../components/ui/Button.jsx';
import { SkeletonList } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { Breadcrumbs } from '../../components/ui/PageHeader.jsx';
import { date } from '../../utils/format.js';
import { inrCompact } from '../../components/ui/formatters.js';

const SORTS = [
  { value: 'newest', label: 'Newest first' }, { value: 'budget_high', label: 'Highest budget' }, { value: 'budget_low', label: 'Lowest budget' },
  { value: 'deadline', label: 'Deadline soonest' }, { value: 'fewest_proposals', label: 'Fewest proposals' },
];
const EXPERIENCE = [{ value: '', label: 'Any' }, { value: 'entry', label: 'Entry' }, { value: 'intermediate', label: 'Mid' }, { value: 'expert', label: 'Expert' }];
const TYPES = [{ value: '', label: 'Any' }, { value: 'fixed', label: 'Fixed' }, { value: 'hourly', label: 'Hourly' }];
const POSTED = [{ value: 1, label: 'Last 24 hours' }, { value: 3, label: 'Last 3 days' }, { value: 7, label: 'Last 7 days' }, { value: 30, label: 'Last 30 days' }];
const FILTER_KEYS = ['categoryId', 'skills', 'budgetType', 'budgetMin', 'budgetMax', 'experience', 'deadlineBefore', 'postedWithin', 'q'];

export default function BrowseJobs() {
  const { user } = useAuth();
  const { categories, skills } = useCatalog();
  const [params, setParams, clear] = useQueryParams();
  const [q, setQ] = useState(params.q || '');
  const [drawer, setDrawer] = useState(false);
  const skillIds = params.skills ? params.skills.split(',').map(Number) : [];

  useEffect(() => { setQ(params.q || ''); }, [params.q]);
  useEffect(() => { document.title = 'Find work - FreelanceHub'; }, []);

  const { data, meta, loading, error, reload } = useFetch(() => jobService.search({ ...params, limit: 10 }), [JSON.stringify(params)]);

  const catName = (id) => categories.find((c) => String(c.id) === String(id))?.name || 'Category';
  const chips = useMemo(() => {
    const out = [];
    if (params.q) out.push({ key: 'q', label: `“${params.q}”`, onRemove: () => setParams({ q: '' }) });
    if (params.categoryId) out.push({ key: 'cat', label: catName(params.categoryId), onRemove: () => setParams({ categoryId: '' }) });
    skillIds.forEach((id) => {
      const s = skills.find((x) => x.id === id);
      if (s) out.push({ key: `s${id}`, label: s.name, onRemove: () => setParams({ skills: skillIds.filter((x) => x !== id) }) });
    });
    if (params.budgetType) out.push({ key: 'bt', label: params.budgetType === 'hourly' ? 'Hourly' : 'Fixed price', onRemove: () => setParams({ budgetType: '' }) });
    if (params.budgetMin || params.budgetMax) {
      const label = params.budgetMin && params.budgetMax ? `${inrCompact(params.budgetMin)} – ${inrCompact(params.budgetMax)}` : params.budgetMin ? `From ${inrCompact(params.budgetMin)}` : `Up to ${inrCompact(params.budgetMax)}`;
      out.push({ key: 'budget', label, onRemove: () => setParams({ budgetMin: '', budgetMax: '' }) });
    }
    if (params.experience) out.push({ key: 'exp', label: `${EXPERIENCE.find((e) => e.value === params.experience)?.label || params.experience} level`, onRemove: () => setParams({ experience: '' }) });
    if (params.postedWithin) out.push({ key: 'pw', label: POSTED.find((p) => String(p.value) === String(params.postedWithin))?.label || 'Recent', onRemove: () => setParams({ postedWithin: '' }) });
    if (params.deadlineBefore) out.push({ key: 'dl', label: `Due by ${date(params.deadlineBefore)}`, onRemove: () => setParams({ deadlineBefore: '' }) });
    return out;
  }, [params, categories, skills]); // eslint-disable-line react-hooks/exhaustive-deps

  const filterCount = FILTER_KEYS.filter((k) => k !== 'q' && params[k]).length;
  const clearAll = () => { clear(); setQ(''); };

  const filters = (
    <>
      <FilterSection title="Category">
        <RadioList name="category" value={params.categoryId || ''} allLabel="All categories"
          options={categories.map((c) => ({ value: c.id, label: c.name, count: c.open_jobs }))} onChange={(v) => setParams({ categoryId: v })} />
      </FilterSection>
      <FilterSection title="Project type">
        <Segmented label="Project type" value={params.budgetType || ''} options={TYPES} onChange={(v) => setParams({ budgetType: v })} />
      </FilterSection>
      <FilterSection title={params.budgetType === 'hourly' ? 'Hourly rate (₹)' : 'Budget (₹)'}>
        <RangeInputs min={params.budgetMin || ''} max={params.budgetMax || ''} onChange={(lo, hi) => setParams({ budgetMin: lo, budgetMax: hi })} />
      </FilterSection>
      <FilterSection title="Experience level">
        <Segmented label="Experience level" value={params.experience || ''} options={EXPERIENCE} onChange={(v) => setParams({ experience: v })} />
      </FilterSection>
      <FilterSection title="Skills">
        <SkillPicker label={<span className="sr-only">Required skills</span>} skills={skills} value={skillIds} onChange={(v) => setParams({ skills: v })} max={10} />
      </FilterSection>
      <FilterSection title="Posted">
        <RadioList name="posted" value={params.postedWithin || ''} allLabel="Any time" options={POSTED} onChange={(v) => setParams({ postedWithin: v })} />
      </FilterSection>
      <FilterSection title="Deadline before">
        <input type="date" aria-label="Deadline before" className="input" value={params.deadlineBefore || ''} onChange={(e) => setParams({ deadlineBefore: e.target.value })} />
      </FilterSection>
    </>
  );

  const total = meta?.total;
  return (
    <div>
      <section className="border-b border-line bg-white">
        <div className="container-page py-8 sm:py-10">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Find work' }]} className="mb-3" />
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-display-sm font-bold sm:text-display-md">{params.categoryId ? `${catName(params.categoryId)} jobs` : 'Find work'}</h1>
              <p className="mt-1 text-ink-500">Open projects posted by clients. Send a proposal with your price and timeline.</p>
            </div>
            {user?.role === 'client' && <Button to="/client/jobs/new" variant="accent">Post a job</Button>}
          </div>
          <div className="mt-6 max-w-3xl">
            <SearchBar value={q} onChange={setQ} onSubmit={(v) => setParams({ q: (v ?? q).trim() })} placeholder="Search jobs by title, skill or keyword"
              onOpenFilters={() => setDrawer(true)} filterCount={filterCount} />
          </div>
        </div>
      </section>

      <div className="container-page py-8">
        <div className="grid gap-8 lg:grid-cols-[264px_1fr]">
          <aside className="hidden lg:block" aria-label="Filters">
            <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-1">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-sans text-base font-semibold">Filters</h2>
                {filterCount > 0 && <button type="button" onClick={clearAll} className="rounded text-xs font-semibold text-navy-700 hover:underline">Reset</button>}
              </div>
              {filters}
            </div>
          </aside>
          <FilterDrawer open={drawer} onClose={() => setDrawer(false)} resultLabel={total !== undefined ? `Show ${total} job${total === 1 ? '' : 's'}` : undefined}>{filters}</FilterDrawer>

          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-600" aria-live="polite">
                {meta ? <><b className="num text-ink-900">{meta.total}</b> job{meta.total === 1 ? '' : 's'} found</> : 'Searching…'}
              </p>
              <label className="flex items-center gap-2 text-sm text-ink-500">
                Sort by
                <select className="input h-9 w-auto py-1 pr-8 text-sm" value={params.sort || 'newest'} onChange={(e) => setParams({ sort: e.target.value }, { keepPage: false })}>
                  {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </label>
            </div>
            <ActiveFilters chips={chips} onClear={clearAll} />

            {loading && !data ? <SkeletonList count={4} avatar={false} /> : error ? <div className="card"><ErrorState message={error} onRetry={reload} /></div> : !data?.length ? (
              <div className="card">
                <EmptyState icon={Briefcase} title="No jobs match these filters" message="Remove a filter or try a broader keyword. New jobs are posted every day."
                  action={chips.length ? <Button variant="secondary" onClick={clearAll}>Clear all filters</Button> : null} />
              </div>
            ) : (
              <>
                <div className={`grid gap-4 transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
                  {data.map((j) => <JobCard key={j.id} job={j} />)}
                </div>
                <div className="card mt-6"><Pagination meta={meta} onChange={(p) => setParams({ page: p })} /></div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
