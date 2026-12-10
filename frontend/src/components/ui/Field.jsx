/** Form field wrappers with label, hint and error message. */
function Wrap({ label, error, hint, required, children, className = '' }) {
  return (
    <div className={className}>
      {label && <label className="label">{label}{required && <span className="text-red-500"> *</span>}</label>}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

const errCls = (error) => (error ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : '');

export function Input({ label, error, hint, required, className, ...props }) {
  return <Wrap {...{ label, error, hint, required, className }}><input className={`input ${errCls(error)}`} required={required} {...props} /></Wrap>;
}

export function Textarea({ label, error, hint, required, className, rows = 4, ...props }) {
  return <Wrap {...{ label, error, hint, required, className }}><textarea rows={rows} className={`input ${errCls(error)}`} required={required} {...props} /></Wrap>;
}

export function Select({ label, error, hint, required, className, options = [], placeholder, ...props }) {
  return (
    <Wrap {...{ label, error, hint, required, className }}>
      <select className={`input ${errCls(error)}`} required={required} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Wrap>
  );
}

export { Wrap as Field };
