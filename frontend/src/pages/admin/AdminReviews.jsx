import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Star } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { adminService } from '../../services/adminService.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { Stars } from '../../components/ui/StarRating.jsx';
import DataTable, { BulkBar } from '../../components/app/DataTable.jsx';
import Drawer from '../../components/app/Drawer.jsx';
import { RatingBars } from '../../components/app/Charts.jsx';
import { AppHeader, DefinitionList, EmptyBlock } from '../../components/app/Blocks.jsx';
import { FilterBar, FilterSelect, SearchBox, StatusTabs } from '../../components/app/Filters.jsx';
import { SectionTitle, runAction, useUrlSort } from '../../components/app/admin/shared.jsx';
import { date, dateTime, titleCase } from '../../utils/format.js';

function ReviewDrawer({ r, onClose, onModerate }) {
  return (
    <Drawer open onClose={onClose} title={`Review of ${r.reviewee_name}`} subtitle={`${r.contract_number} · ${r.contract_title}`}
      footer={(
        <Button size="sm" variant={r.is_hidden ? 'accent' : 'danger'} icon={r.is_hidden ? Eye : EyeOff} onClick={() => onModerate(r)}>
          {r.is_hidden ? 'Restore review' : 'Hide review'}
        </Button>
      )}>
      <div className="flex flex-wrap items-center gap-3">
        <Stars value={r.rating_overall} size="h-5 w-5" />
        {r.is_hidden ? <Badge tone="red">Hidden</Badge> : <Badge tone="green">Visible</Badge>}
      </div>
      <blockquote className="mt-4 rounded-lg border-l-4 border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
        {r.comment || <span className="italic text-slate-400">No written comment.</span>}
      </blockquote>

      <SectionTitle>Category ratings</SectionTitle>
      <RatingBars items={[
        { name: 'quality', value: r.rating_quality }, { name: 'communication', value: r.rating_communication },
        { name: 'timeliness', value: r.rating_timeliness }, { name: 'professionalism', value: r.rating_professionalism },
      ]} />

      <SectionTitle>People</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2">
        {[['Written by', r.reviewer_name, r.reviewer_avatar, r.reviewer_role, r.reviewer_id], ['About', r.reviewee_name, r.reviewee_avatar, r.reviewee_role, r.reviewee_id]].map(([k, n, a, role, id]) => (
          <div key={k} className="flex items-center gap-3 rounded-lg border border-slate-100 p-3">
            <Avatar src={a} name={n} size="sm" />
            <div className="min-w-0 text-sm">
              <p className="text-xs text-slate-500">{k}</p>
              <Link to={role === 'freelancer' ? `/freelancers/${id}` : `/clients/${id}`} className="font-medium hover:underline">{n}</Link>
              <span className="text-xs text-slate-400"> · {titleCase(role || '')}</span>
            </div>
          </div>
        ))}
      </div>

      <SectionTitle>Details</SectionTitle>
      <DefinitionList items={[
        ['Posted', dateTime(r.created_at)],
        ['Contract', <Link key="c" to={`/contracts/${r.contract_id}`} className="link">{r.contract_number}</Link>],
        r.moderator_name && ['Moderated by', r.moderator_name],
        r.moderation_reason && ['Moderation reason', r.moderation_reason],
      ]} />
    </Drawer>
  );
}

export default function AdminReviews() {
  const confirm = useConfirm();
  const [params, setParams] = useQueryParams();
  const [sort, onSort] = useUrlSort(params, setParams);
  const [selected, setSelected] = useState([]);
  const [viewing, setViewing] = useState(null);
  const { data, meta, loading, error, reload } = useFetch(() => adminService.reviews({ ...params, limit: 15 }), [JSON.stringify(params)]);
  const counts = meta?.counts || {};

  const ask = (hide, what) => confirm({
    title: `${hide ? 'Hide' : 'Restore'} ${what}?`,
    message: hide ? 'Hidden reviews disappear from public profiles and the rating is recalculated immediately.' : 'The review shows on the public profile again and the rating is recalculated.',
    danger: hide, confirmLabel: hide ? 'Hide' : 'Restore',
    input: { label: hide ? 'Moderation reason (kept in the audit log)' : 'Note (optional)', required: hide },
  });

  const moderate = async (r) => {
    const hide = !r.is_hidden;
    const reason = await ask(hide, 'this review');
    if (reason === false) return;
    if (await runAction(() => adminService.moderateReview(r.id, hide, reason || undefined), hide ? 'Review hidden and ratings recalculated' : 'Review restored')) {
      setViewing(null);
      reload();
    }
  };

  const bulk = async (hide) => {
    const reason = await ask(hide, `${selected.length} review${selected.length > 1 ? 's' : ''}`);
    if (reason === false) return;
    if (await runAction(() => adminService.bulkModerateReviews(selected, hide, reason || undefined), (r) => r.message)) { setSelected([]); reload(); }
  };

  const tab = params.maxRating === '2' ? 'low' : params.hidden === 'true' ? 'hidden' : params.hidden === 'false' ? 'visible' : '';
  const setTab = (v) => {
    setSelected([]);
    setParams({ hidden: v === 'hidden' ? 'true' : v === 'visible' ? 'false' : '', maxRating: v === 'low' ? '2' : '' });
  };

  const columns = [
    { key: 'rating', header: 'Rating', sortable: true, render: (r) => <Stars value={r.rating_overall} size="h-3.5 w-3.5" /> },
    {
      key: 'comment', header: 'Review',
      render: (r) => (
        <div className="max-w-[380px]">
          <p className={`truncate ${r.is_hidden ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{r.comment || <span className="italic text-slate-400">No comment</span>}</p>
          <p className="truncate text-xs text-slate-500">{r.contract_title}</p>
        </div>
      ),
    },
    { key: 'reviewer', header: 'From', sortable: true, hideBelow: 'md', render: (r) => <span>{r.reviewer_name}<span className="block text-xs capitalize text-slate-400">{r.reviewer_role}</span></span> },
    { key: 'reviewee', header: 'About', sortable: true, hideBelow: 'md', render: (r) => <span>{r.reviewee_name}<span className="block text-xs capitalize text-slate-400">{r.reviewee_role}</span></span> },
    { key: 'state', header: 'Visibility', render: (r) => (r.is_hidden ? <Badge tone="red">Hidden</Badge> : <Badge tone="green">Visible</Badge>) },
    { key: 'created', header: 'Posted', sortable: true, hideBelow: 'sm', render: (r) => date(r.created_at) },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'right',
      render: (r) => <Button size="sm" variant="ghost" className={r.is_hidden ? 'text-emerald-700' : 'text-red-600'} onClick={(e) => { e.stopPropagation(); moderate(r); }}>{r.is_hidden ? 'Restore' : 'Hide'}</Button>,
    },
  ];

  return (
    <>
      <AppHeader title="Review moderation" subtitle={counts.all ? `${counts.all} reviews · platform average ${Number(counts.average).toFixed(2)} ★` : 'Hide abusive or fake reviews; ratings recalculate automatically.'} />
      <StatusTabs className="mb-4" value={tab} onChange={setTab}
        tabs={[
          { value: '', label: 'All', count: counts.all },
          { value: 'visible', label: 'Visible', count: counts.visible || 0 },
          { value: 'hidden', label: 'Hidden', count: counts.hidden || 0 },
          { value: 'low', label: '2 stars or less', count: counts.low || 0 },
        ]} />
      <div className="card overflow-hidden">
        <FilterBar right={<span className="text-xs text-slate-500">{meta ? `${meta.total} result${meta.total === 1 ? '' : 's'}` : ''}</span>}>
          <SearchBox value={params.q || ''} onChange={(q) => setParams({ q })} placeholder="Search people, contract or text" />
          {tab !== 'low' && (
            <FilterSelect label="Maximum rating" value={params.maxRating || ''} onChange={(maxRating) => setParams({ maxRating })} className="w-44"
              options={[{ value: '', label: 'Any rating' }, { value: '4', label: '4 stars or less' }, { value: '3', label: '3 stars or less' }, { value: '1', label: '1 star' }]} />
          )}
        </FilterBar>
        <BulkBar count={selected.length} onClear={() => setSelected([])}>
          <Button size="sm" variant="danger" icon={EyeOff} onClick={() => bulk(true)}>Hide</Button>
          <Button size="sm" variant="secondary" icon={Eye} onClick={() => bulk(false)}>Restore</Button>
        </BulkBar>
        <DataTable
          columns={columns} rows={data} loading={loading} error={error} onRetry={reload}
          sort={sort} onSort={onSort} selectable selected={selected} onSelect={setSelected} onRowClick={setViewing}
          empty={<EmptyBlock icon={Star} title="No reviews match" message="Reviews appear here after contracts are completed." />}
        />
        <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
      </div>
      {viewing && <ReviewDrawer r={viewing} onClose={() => setViewing(null)} onModerate={moderate} />}
    </>
  );
}
