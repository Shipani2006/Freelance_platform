import { initials } from '../../utils/format.js';

export default function Avatar({ src, name = '', size = 'md', online }) {
  const sizes = { xs: 'h-7 w-7 text-[10px]', sm: 'h-9 w-9 text-xs', md: 'h-11 w-11 text-sm', lg: 'h-16 w-16 text-lg', xl: 'h-24 w-24 text-2xl' };
  return (
    <span className={`relative inline-flex shrink-0 ${sizes[size]}`}>
      {src
        ? <img src={src} alt={name} className="h-full w-full rounded-full object-cover ring-2 ring-white" />
        : <span className="flex h-full w-full items-center justify-center rounded-full bg-navy-100 font-semibold text-navy-700 ring-2 ring-white">{initials(name) || '?'}</span>}
      {online !== undefined && (
        <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${online ? 'bg-accent-500' : 'bg-slate-300'}`} title={online ? 'Online' : 'Offline'} />
      )}
    </span>
  );
}
