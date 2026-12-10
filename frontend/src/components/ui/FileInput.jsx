import { useRef } from 'react';
import { Paperclip, X } from 'lucide-react';
import { fileSize } from '../../utils/format.js';

/** Multi-file picker with a removable list. */
export default function FileInput({ label = 'Attachments', files, onChange, accept, multiple = true, max = 5, hint }) {
  const ref = useRef(null);
  const add = (e) => {
    const picked = Array.from(e.target.files || []);
    onChange([...(multiple ? files : []), ...picked].slice(0, max));
    e.target.value = '';
  };
  return (
    <div>
      {label && <span className="label">{label}</span>}
      <button type="button" onClick={() => ref.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 px-4 py-4 text-sm text-slate-500 hover:border-navy-400 hover:text-navy-700">
        <Paperclip className="h-4 w-4" /> Choose file{multiple ? 's' : ''}
      </button>
      <input ref={ref} type="file" className="hidden" accept={accept} multiple={multiple} onChange={add} />
      <p className="mt-1 text-xs text-slate-500">{hint || `Up to ${max} file${max > 1 ? 's' : ''}, 10 MB each. Images, PDF, Office docs, TXT, CSV, ZIP.`}</p>
      {files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-1.5 text-sm">
              <span className="truncate">{f.name} <span className="text-slate-400">({fileSize(f.size)})</span></span>
              <button type="button" onClick={() => onChange(files.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-600" aria-label={`Remove ${f.name}`}><X className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** List of stored attachments (from the API). */
export function AttachmentList({ items = [] }) {
  if (!items.length) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((a) => (
        <li key={a.id || a.file_path}>
          <a href={a.file_path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-navy-700 hover:bg-slate-50">
            <Paperclip className="h-3.5 w-3.5" />{a.file_name}{a.size_bytes ? <span className="text-slate-400">({fileSize(a.size_bytes)})</span> : null}
          </a>
        </li>
      ))}
    </ul>
  );
}
