/**
 * Card container.
 * Props: title, subtitle, action, icon, children, className, bodyClass (default 'p-5'), footer, hover (adds hover lift), as.
 */
export default function Card({ title, subtitle, action, icon: Icon, children, className = '', bodyClass = 'p-5', footer, hover = false, as: Tag = 'div', id }) {
  return (
    <Tag id={id} className={`card ${hover ? 'card-hover' : ''} ${className}`}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {Icon && <span className="rounded-lg bg-navy-50 p-1.5 text-navy-700"><Icon className="h-4 w-4" aria-hidden="true" /></span>}
            <div className="min-w-0">
              {title && <h3 className="text-base font-semibold leading-6">{title}</h3>}
              {subtitle && <p className="mt-0.5 text-xs text-ink-500">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={bodyClass}>{children}</div>
      {footer && <div className="rounded-b-xl border-t border-slate-100 bg-slate-50/60 px-5 py-3">{footer}</div>}
    </Tag>
  );
}
