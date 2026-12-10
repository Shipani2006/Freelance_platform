import { useRef, useState } from 'react';
import { Paperclip, UploadCloud, X, FileText } from 'lucide-react';
import { fileSize } from '../../utils/format.js';

/** Multi-file picker with a removable list. */
export default function FileInput({ label = 'Attachments', files, onChange, accept, multiple = true, max = 5, hint }) {
  const ref = useRef(null);
  const [drag, setDrag] = useState(false);
  const addFiles = (picked) => onChange([...(multiple ? files : []), ...picked].slice(0, max));
  const add = (e) => {
    addFiles(Array.from(e.target.files || []));
    e.target.value = '';
  };
  const onDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    addFiles(Array.from(e.dataTransfer.files || []).slice(0, multiple ? max : 1));
  };
  return (
    <div>
      {label && <span className="label">{label}</span>}
      <button
        type="button"
        onClick={() => ref.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        className={`flex w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 ${drag ? 'border-accent-500 bg-accent-50 text-accent-800' : 'border-slate-300 bg-slate-50/50 text-ink-500 hover:border-navy-300 hover:bg-navy-50/40 hover:text-navy-700'}`}
      >
        <UploadCloud className="h-6 w-6" aria-hidden="true" />
        <span><b className="font-semibold text-navy-700">Choose file{multiple ? 's' : ''}</b> or drag and drop</span>
      </button>
      <input ref={ref} type="file" className="hidden" accept={accept} multiple={multiple} onChange={add} />
      <p className="mt-1.5 text-xs text-ink-500">{hint || `Up to ${max} file${max > 1 ? 's' : ''}, 10 MB each. Images, PDF, Office docs, TXT, CSV, ZIP.`}</p>
      {files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm">
              <span className="flex min-w-0 items-center gap-2"><FileText className="h-4 w-4 shrink-0 text-navy-500" aria-hidden="true" /><span className="truncate">{f.name}</span> <span className="shrink-0 text-xs text-ink-400">{fileSize(f.size)}</span></span>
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
          <a href={a.file_path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-navy-700 transition hover:border-navy-200 hover:bg-navy-50">
            <Paperclip className="h-3.5 w-3.5" />{a.file_name}{a.size_bytes ? <span className="text-slate-400">({fileSize(a.size_bytes)})</span> : null}
          </a>
        </li>
      ))}
    </ul>
  );
}
