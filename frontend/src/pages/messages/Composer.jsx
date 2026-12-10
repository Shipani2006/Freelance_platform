import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { FileText, Paperclip, Send, X } from 'lucide-react';
import Spinner from '../../components/ui/Spinner.jsx';
import { fileSize } from '../../utils/format.js';
import { MAX_BODY, MAX_FILES, MAX_FILE_MB } from './chatUtils.js';

/** Validate and merge picked/dropped files into the pending list. */
export function mergeFiles(current, picked) {
  const big = picked.find((f) => f.size > MAX_FILE_MB * 1024 * 1024);
  if (big) toast.error(`${big.name} is larger than ${MAX_FILE_MB} MB`);
  const ok = picked.filter((f) => f.size <= MAX_FILE_MB * 1024 * 1024);
  const next = [...current, ...ok];
  if (next.length > MAX_FILES) toast.error(`You can attach up to ${MAX_FILES} files per message`);
  return next.slice(0, MAX_FILES);
}

function PendingFile({ file, onRemove }) {
  const url = useMemo(() => (file.type.startsWith('image/') ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return (
    <li className="group relative flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-1.5 pr-7 text-xs">
      {url ? <img src={url} alt="" className="h-10 w-10 rounded object-cover" /> : <span className="flex h-10 w-10 items-center justify-center rounded bg-slate-100"><FileText className="h-4 w-4 text-slate-500" /></span>}
      <span className="max-w-[140px]">
        <span className="block truncate font-medium text-slate-700">{file.name}</span>
        <span className="text-slate-400">{fileSize(file.size)}</span>
      </span>
      <button type="button" onClick={onRemove} className="absolute right-1 top-1 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600" aria-label={`Remove ${file.name}`}><X className="h-3.5 w-3.5" /></button>
    </li>
  );
}

export default function Composer({ files, setFiles, onSend, onTyping, sending, disabled, placeholder }) {
  const [text, setText] = useState('');
  const ref = useRef(null);
  const fileRef = useRef(null);

  // Auto-grow the textarea up to ~6 lines
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  const submit = async (e) => {
    e?.preventDefault();
    if (sending || disabled || (!text.trim() && !files.length)) return;
    const okSent = await onSend(text.trim());
    if (okSent) { setText(''); ref.current?.focus(); }
  };

  const onPaste = (e) => {
    const pasted = [...(e.clipboardData?.files || [])];
    if (pasted.length) { e.preventDefault(); setFiles((f) => mergeFiles(f, pasted)); }
  };

  const over = text.length > MAX_BODY;
  return (
    <form onSubmit={submit} className="border-t border-slate-100 bg-white p-3">
      {files.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2" aria-label="Files to send">
          {files.map((f, i) => <PendingFile key={`${f.name}-${f.size}-${i}`} file={f} onRemove={() => setFiles((x) => x.filter((_, j) => j !== i))} />)}
        </ul>
      )}
      <div className="flex items-end gap-2">
        <button type="button" disabled={disabled} className="rounded-lg p-2.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40" onClick={() => fileRef.current?.click()} aria-label="Attach files" title={`Attach up to ${MAX_FILES} files (${MAX_FILE_MB} MB each)`}>
          <Paperclip className="h-5 w-5" />
        </button>
        <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => { setFiles((f) => mergeFiles(f, [...e.target.files])); e.target.value = ''; }} />
        <div className="relative flex-1">
          <label htmlFor="chat-input" className="sr-only">Message</label>
          <textarea id="chat-input" ref={ref} rows={1} disabled={disabled}
            className={`input max-h-40 min-h-[42px] resize-none py-2.5 leading-5 ${over ? 'border-rose-400' : ''}`}
            placeholder={placeholder} value={text} onPaste={onPaste}
            onChange={(e) => { setText(e.target.value); onTyping(); }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
          {text.length > MAX_BODY - 500 && <span className={`absolute bottom-1 right-2 text-[10px] ${over ? 'text-rose-600' : 'text-slate-400'}`}>{text.length}/{MAX_BODY}</span>}
        </div>
        <button type="submit" disabled={disabled || sending || over || (!text.trim() && !files.length)}
          className="rounded-lg bg-navy-800 p-2.5 text-white transition hover:bg-navy-900 focus:outline-none focus-visible:ring-4 focus-visible:ring-navy-200 disabled:opacity-40" aria-label="Send message">
          {sending ? <Spinner className="h-5 w-5 text-white" /> : <Send className="h-5 w-5" />}
        </button>
      </div>
      <p className="mt-1.5 hidden text-[11px] text-slate-400 sm:block">Enter to send · Shift + Enter for a new line · drop or paste files to attach</p>
    </form>
  );
}
