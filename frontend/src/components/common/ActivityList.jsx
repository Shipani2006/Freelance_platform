import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { timeAgo } from '../../utils/format.js';
import EmptyState from '../ui/EmptyState.jsx';

export default function ActivityList({ items = [] }) {
  if (!items.length) return <EmptyState icon={Bell} title="No recent activity" />;
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((a) => {
        const body = (
          <>
            <p className="text-sm font-medium text-slate-800">{a.title}</p>
            {a.message && <p className="line-clamp-1 text-sm text-slate-500">{a.message}</p>}
            <p className="mt-0.5 text-xs text-slate-400">{timeAgo(a.created_at)}</p>
          </>
        );
        return <li key={a.id} className="py-3">{a.link ? <Link to={a.link} className="block hover:opacity-80">{body}</Link> : body}</li>;
      })}
    </ul>
  );
}
