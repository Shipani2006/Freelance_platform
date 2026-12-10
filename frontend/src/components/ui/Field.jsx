import { cloneElement, isValidElement, useId } from 'react';
import { AlertCircle } from 'lucide-react';

/** Form field wrappers with label, hint and error message (labels are linked to inputs for screen readers). */
function Wrap({ label, error, hint, required, children, className = '', id: idProp }) {
  const auto = useId();
  const id = idProp || auto;
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  const isDom = isValidElement(children) && typeof children.type === 'string';
  const child = isDom
    ? cloneElement(children, { id: children.props.id || id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })
    : children;
  return (
    <div className={className}>
      {label && <label htmlFor={isDom ? (children.props.id || id) : idProp} className="label">{label}{required && <span className="text-red-500" aria-hidden="true"> *</span>}</label>}
      {child}
      {hint && !error && <p id={`${id}-hint`} className="mt-1.5 text-xs text-ink-500">{hint}</p>}
      {error && <p id={`${id}-err`} className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-600"><AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{error}</p>}
    </div>
  );
}

const errCls = (error) => (error ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : '');

export function Input({ label, error, hint, required, className, id, icon: Icon, ...props }) {
  const auto = useId();
  if (Icon) {
    const iid = id || auto;
    return (
      <Wrap {...{ label, error, hint, required, className }} id={iid}>
        <InputWithIcon icon={Icon} error={error} required={required} id={iid} aria-invalid={error ? true : undefined} {...props} />
      </Wrap>
    );
  }
  return <Wrap {...{ label, error, hint, required, className, id }}><input className={`input ${errCls(error)}`} required={required} {...props} /></Wrap>;
}

function InputWithIcon({ icon: Icon, error, id, ...props }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
      <input id={id} className={`input pl-9 ${errCls(error)}`} {...props} />
    </div>
  );
}

export function Textarea({ label, error, hint, required, className, id, rows = 4, ...props }) {
  return <Wrap {...{ label, error, hint, required, className, id }}><textarea rows={rows} className={`input ${errCls(error)}`} required={required} {...props} /></Wrap>;
}

export function Select({ label, error, hint, required, className, id, options = [], placeholder, ...props }) {
  return (
    <Wrap {...{ label, error, hint, required, className, id }}>
      <select className={`input pr-8 ${errCls(error)}`} required={required} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Wrap>
  );
}

/** Checkbox with label. */
export function Checkbox({ label, description, className = '', ...props }) {
  const id = useId();
  return (
    <div className={`flex items-start gap-2.5 ${className}`}>
      <input id={props.id || id} type="checkbox" className="mt-0.5 h-4 w-4 rounded border-slate-300 text-accent-600 focus:ring-accent-500" {...props} />
      <label htmlFor={props.id || id} className="text-sm text-ink-700">
        {label}
        {description && <span className="block text-xs text-ink-500">{description}</span>}
      </label>
    </div>
  );
}

export { Wrap as Field };
