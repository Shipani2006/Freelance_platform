import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

/**
 * Consistent page header.
 * Props: title, subtitle, actions, children, icon, breadcrumbs ([{ label, to? }]), className.
 */
export default function PageHeader({ title, subtitle, actions, children, icon: Icon, breadcrumbs, className = '' }) {
  return (
    <div className={`fh-enter mb-6 ${className}`}>
      {breadcrumbs?.length > 0 && <Breadcrumbs items={breadcrumbs} className="mb-3" />}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          {Icon && <span className="hidden rounded-xl bg-navy-800 p-2.5 text-white shadow-sm sm:inline-flex"><Icon className="h-5 w-5" aria-hidden="true" /></span>}
          <div className="min-w-0">
            <h1 className="text-display-sm font-bold sm:text-[2rem] sm:leading-[2.4rem]">{title}</h1>
            {subtitle && <p className="mt-1 max-w-2xl text-sm text-ink-500">{subtitle}</p>}
            {children}
          </div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Breadcrumbs({ items = [], className = '', light = false }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className={`flex flex-wrap items-center gap-1 text-xs ${light ? 'text-navy-200' : 'text-ink-500'}`}>
        {items.map((b, i) => (
          <li key={`${b.label}-${i}`} className="inline-flex items-center gap-1">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />}
            {b.to && i < items.length - 1
              ? <Link to={b.to} className={`rounded hover:underline ${light ? 'hover:text-white' : 'hover:text-ink-800'}`}>{b.label}</Link>
              : <span aria-current={i === items.length - 1 ? 'page' : undefined} className={`max-w-[16rem] truncate ${light ? 'text-white' : 'font-medium text-ink-700'}`}>{b.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
