import { Link } from 'react-router-dom';

/** Brand mark: an "F" drawn as a milestone track, ending in a green node. */
export function LogoMark({ className = 'h-8 w-8', light = false }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill={light ? '#ffffff' : '#0f2a4a'} />
      <path d="M10.5 24V8.5h11" stroke={light ? '#0f2a4a' : '#ffffff'} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M10.5 16h6" stroke={light ? '#0f2a4a' : '#ffffff'} strokeWidth="3.2" strokeLinecap="round" fill="none" />
      <circle cx="22" cy="16" r="3.2" fill="#22c55e" />
    </svg>
  );
}

export default function Logo({ light = false, to = '/', compact = false }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 rounded-lg" aria-label="FreelanceHub home">
      <LogoMark light={light} />
      {!compact && (
        <span className={`font-display text-[1.2rem] font-bold tracking-tight ${light ? 'text-white' : 'text-navy-900'}`}>
          Freelance<span className={light ? 'text-accent-300' : 'text-accent-600'}>Hub</span>
        </span>
      )}
    </Link>
  );
}
