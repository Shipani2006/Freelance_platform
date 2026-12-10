import { Link } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';
import { StatusBadge } from '../ui/Badge.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { date, money } from '../../utils/format.js';

export default function DeadlineList({ items = [] }) {
  if (!items.length) return <EmptyState icon={CalendarClock} title="No upcoming deadlines" />;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((m) => (
        <li key={m.id} className="flex items-center justify-between gap-3 py-3">
          <Link to={`/contracts/${m.contract_id}`} className="min-w-0 hover:opacity-80">
            <p className="truncate text-sm font-medium">{m.title}</p>
            <p className="truncate text-xs text-slate-500">{m.contract_title} · {money(m.amount)}</p>
          </Link>
          <div className="shrink-0 text-right">
            <p className={`text-xs font-semibold ${m.due_date < today ? 'text-red-600' : 'text-slate-600'}`}>{m.due_date < today ? 'Overdue · ' : ''}{date(m.due_date)}</p>
            <StatusBadge status={m.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}
