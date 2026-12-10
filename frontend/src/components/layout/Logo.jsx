import { Link } from 'react-router-dom';

export default function Logo({ light = false, to = '/' }) {
  return (
    <Link to={to} className="flex items-center gap-2">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500 text-base font-extrabold text-white">F</span>
      <span className={`text-lg font-bold tracking-tight ${light ? 'text-white' : 'text-navy-800'}`}>Freelance<span className="text-accent-500">Hub</span></span>
    </Link>
  );
}
