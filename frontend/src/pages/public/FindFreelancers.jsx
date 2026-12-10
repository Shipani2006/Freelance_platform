import { useEffect, useMemo, useState } from 'react';
import { LayoutGrid, List, Users } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useCatalog from '../../hooks/useCatalog.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { profileService } from '../../services/profileService.js';
import { useSocket } from '../../context/SocketContext.jsx';
import FreelancerCard from '../../components/common/FreelancerCard.jsx';
import SkillPicker from '../../components/common/SkillPicker.jsx';
import { ActiveFilters, FilterDrawer, FilterSection, RadioList, RangeInputs, SearchBar, Segmented } from '../../components/common/Filters.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Button from '../../components/ui/Button.jsx';
import { Checkbox } from '../../components/ui/Field.jsx';
import { SkeletonList } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { Breadcrumbs } from '../../components/ui/PageHeader.jsx';
import { inrCompact } from '../../components/ui/formatters.js';

const SORTS = [
  { value: 'rating', label: 'Top rated' }, { value: 'projects', label: 'Most projects' }, { value: 'rate_low', label: 'Lowest rate' },
  { value: 'rate_high', label: 'Highest rate' }, { value: 'newest', label: 'Newest' },
];
const EXPERIENCE = [{ value: '', label: 'Any' }, { value: 'entry', label: 'Entry' }, { value: 'intermediate', label: 'Mid' }, { value: 'expert', label: 'Expert' }];
const RATINGS = [{ value: 4.5, label: '4.5 and up' }, { value: 4, label: '4.0 and up' }, { value: 3, label: '3.0 and up' }];
const PROJECTS = [{ value: 1, label: '1 or more' }, { value: 5, label: '5 or more' }, { value: 10, label: '10 or more' }];
const AVAIL = [{ value: '', label: 'Any' }, { value: 'available', label: 'Available' }, { value: 'busy', label: 'Busy' }];

export default function FindFreelancers() {
  const { categories, skills } = useCatalog();
  const socket = useSocket();
  const [params, setParams, clear] = useQueryParams();
  const [q, setQ] = useState(params.q || '');
  const [drawer, setDrawer] = useState(false);
  const [layout, setLayout] = useState(() => localStorage.getItem('fh_talent_layout') || 'grid');
  const skillIds = params.skills ? params.skills.split(',').map(Number) : [];
  useEffect(() => { setQ(params.q || ''); }, [params.q]);
  useEffect(() => { document.title = 'Find freelancers - FreelanceHub'; }, []);
  useEffect(() => { localStorage.setItem('fh_talent_layout', layout); }, [layout]);

  const { data, meta, loading, error, reload } = useFetch(() => profileService.searchFreelancers({ ...params, limit: 12 }), [JSON.stringify(params)]);

  const catName = (id) => categories.find((c) => String(c.id) === String(id))?.name || 'Category';
  const chips = useMemo(() => {
    const out = [];
    if (params.q) out.push({ key: 'q', label: `“${params.q}”`, onRemove: () => setParams({ q: '' }) });
    if (params.categoryId) out.push({ key: 'cat', label: catName(params.categoryId), onRemove: () => setParams({ categoryId: '' }) });
    skillIds.forEach((id) => {
      const s = skills.find((x) => x.id === id);
      if (s) out.push({ key: `s${id}`, label: s.name, onRemove: () => setParams({ skills: skillIds.filter((x) => x !== id) }) });
    });
    if (params.minRate || params.maxRate) {
      const label = params.minRate && params.maxRate ? `${inrCompact(params.minRate)} – ${inrCompact(params.maxRate)}/hr` : params.minRate ? `From ${inrCompact(params.minRate)}/hr` : `Up to ${inrCompact(params.maxRate)}/hr`;
      out.push({ key: 'rate', label, onRemove: () => setParams({ minRate: '', maxRate: '' }) });
    }
    if (params.minRating) out.push({ key: 'rating', label: `${params.minRating}+ stars`, onRemove: () => setParams({ minRating: '' }) });
    if (params.experience) out.push({ key: 'exp', label: `${EXPERIENCE.find((e) => e.value === params.experience)?.label || params.experience} level`, onRemove: () => setParams({ experience: '' }) });
    if (params.minProjects) out.push({ key: 'proj', label: `${params.minProjects}+ projects`, onRemove: () => setParams({ minProjects: '' }) });
    if (params.availability) out.push({ key: 'av', label: params.availability === 'available' ? 'Available now' : 'Busy', onRemove: () => setParams({ availability: '' }) });
    if (params.verified === 'true') out.push({ key: 'ver', label: 'Verified only', onRemove: () => setParams({ verified: '' }) });
    return out;
  }, [params, categories, skills]); // eslint-disable-line react-hooks/exhaustive-deps

  const filterCount = chips.filter((c) => c.key !== 'q').length;
  const clearAll = () => { clear(); setQ(''); };

  const filters = (
    <>
      <FilterSection title="Category">
        <RadioList name="category" value={params.categoryId || ''} allLabel="All categories" options={categories.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => setParams({ categoryId: v })} />
      </FilterSection>
      <FilterSection title="Skills">
        <SkillPicker label={<span className="sr-only">Skills</span>} skills={skills} value={skillIds} onChange={(v) => setParams({ skills: v })} max={10} />
      </FilterSection>
      <FilterSection title="Hourly rate (₹)">
        <RangeInputs min={params.minRate || ''} max={params.maxRate || ''} onChange={(lo, hi) => setParams({ minRate: lo, maxRate: hi })} />
      </FilterSection>
      <FilterSection title="Rating">
        <RadioList name="rating" value={params.minRating || ''} allLabel="Any rating" options={RATINGS} onChange={(v) => setParams({ minRating: v })} />
      </FilterSection>
      <FilterSection title="Experience level">
        <Segmented label="Experience level" value={params.experience || ''} options={EXPERIENCE} onChange={(v) => setParams({ experience: v })} />
      </FilterSection>
      <FilterSection title="Completed projects">
        <RadioList name="projects" value={params.minProjects || ''} allLabel="Any" options={PROJECTS} onChange={(v) => setParams({ minProjects: v })} />
      </FilterSection>
      <FilterSection title="Availability">
        <Segmented label="Availability" value={params.availability || ''} options={AVAIL} onChange={(v) => setParams({ availability: v })} />
        <Checkbox className="mt-4" label="Verified freelancers only" checked={params.verified === 'true'} onChange={(e) => setParams({ verified: e.target.checked ? 'true' : '' })} />
      </FilterSection>
    </>
  );

  const total = meta?.total;
  const isOnline = (id) => (socket?.isOnline?.(id) ? true : undefined); // only mark people who are online
  return (
    <div>
      <section className="border-b border-line bg-white">
        <div className="container-page py-8 sm:py-10">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Find talent' }]} className="mb-3" />
          <h1 className="text-display-sm font-bold sm:text-display-md">{params.categoryId ? `${catName(params.categoryId)} freelancers` : 'Find freelancers'}</h1>
          <p className="mt-1 text-ink-500">Compare skills, rates and reviews from completed contracts, then message or invite.</p>
          <div className="mt-6 max-w-3xl">
            <SearchBar value={q} onChange={setQ} onSubmit={(v) => setParams({ q: (v ?? q).trim() })} placeholder="Search by name, title or skill"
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
          <FilterDrawer open={drawer} onClose={() => setDrawer(false)} resultLabel={total !== undefined ? `Show ${total} freelancer${total === 1 ? '' : 's'}` : undefined}>{filters}</FilterDrawer>

          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-600" aria-live="polite">{meta ? <><b className="num text-ink-900">{meta.total}</b> freelancer{meta.total === 1 ? '' : 's'}</> : 'Searching…'}</p>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 text-sm text-ink-500">
                  Sort by
                  <select className="input h-9 w-auto py-1 pr-8 text-sm" value={params.sort || 'rating'} onChange={(e) => setParams({ sort: e.target.value })}>
                    {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </label>
                <div className="hidden rounded-lg border border-line bg-white p-0.5 sm:flex" role="group" aria-label="Layout">
                  {[['grid', LayoutGrid, 'Grid view'], ['row', List, 'List view']].map(([v, Icon, l]) => (
                    <button key={v} type="button" onClick={() => setLayout(v)} aria-pressed={layout === v} aria-label={l}
                      className={`rounded-md p-1.5 ${layout === v ? 'bg-navy-800 text-white' : 'text-ink-500 hover:bg-slate-100'}`}><Icon className="h-4 w-4" /></button>
                  ))}
                </div>
              </div>
            </div>
            <ActiveFilters chips={chips} onClear={clearAll} />

            {loading && !data ? <SkeletonList count={6} layout={layout === 'grid' ? 'grid' : 'list'} /> : error ? <div className="card"><ErrorState message={error} onRetry={reload} /></div> : !data?.length ? (
              <div className="card">
                <EmptyState icon={Users} title="No freelancers match these filters" message="Try fewer skills, a wider rate range or a lower minimum rating."
                  action={chips.length ? <Button variant="secondary" onClick={clearAll}>Clear all filters</Button> : null} />
              </div>
            ) : (
              <>
                <div className={`grid gap-4 transition-opacity ${layout === 'grid' ? 'sm:grid-cols-2 xl:grid-cols-3' : ''} ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
                  {data.map((f) => <FreelancerCard key={f.id} f={f} layout={layout === 'row' ? 'row' : 'card'} online={isOnline(f.id)} />)}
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
