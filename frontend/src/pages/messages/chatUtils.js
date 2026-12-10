/** Helpers shared by the messaging screens. */
const toDate = (d) => new Date(String(d).includes('T') ? d : String(d).replace(' ', 'T'));

export function dayLabel(d) {
  const day = toDate(d);
  const today = new Date();
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(today) - start(day)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return day.toLocaleDateString('en-IN', { weekday: 'long' });
  return day.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: day.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

export const sameDay = (a, b) => toDate(a).toDateString() === toDate(b).toDateString();

/** Messages from one sender less than 5 minutes apart are drawn as one group. */
export const continues = (prev, m) => prev && prev.sender_id === m.sender_id && sameDay(prev.created_at, m.created_at)
  && toDate(m.created_at) - toDate(prev.created_at) < 5 * 60 * 1000;

/** Short list timestamp: time today, weekday this week, otherwise date. */
export function listTime(d) {
  if (!d) return '';
  const day = toDate(d);
  const label = dayLabel(d);
  if (label === 'Today') return day.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  if (label === 'Yesterday') return 'Yesterday';
  const diff = (Date.now() - day.getTime()) / 86400000;
  if (diff < 7) return day.toLocaleDateString('en-IN', { weekday: 'short' });
  return day.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export const isImage = (a) => String(a.mime_type || '').startsWith('image/');

export const MAX_FILES = 5;
export const MAX_FILE_MB = 10;
export const MAX_BODY = 5000;
