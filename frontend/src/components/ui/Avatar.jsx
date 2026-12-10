import { useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { initials } from '../../utils/format.js';
import { hashString } from './formatters.js';

// Hand-picked gradient pairs that keep white initials above 4.5:1 contrast.
const GRADIENTS = [
  ['#0f2a4a', '#2f5a94'], ['#14532d', '#16a34a'], ['#7c2d12', '#c2410c'], ['#4c1d95', '#7c3aed'],
  ['#0c4a6e', '#0284c7'], ['#831843', '#db2777'], ['#134e4a', '#0d9488'], ['#713f12', '#b45309'],
  ['#1e3a8a', '#4f46e5'], ['#3f3f46', '#71717a'],
];

const SIZES = {
  xs: { box: 'h-7 w-7 text-[10px]', dot: 'h-2 w-2', badge: 'h-3 w-3' },
  sm: { box: 'h-9 w-9 text-xs', dot: 'h-2.5 w-2.5', badge: 'h-3.5 w-3.5' },
  md: { box: 'h-11 w-11 text-sm', dot: 'h-3 w-3', badge: 'h-4 w-4' },
  lg: { box: 'h-16 w-16 text-lg', dot: 'h-3.5 w-3.5', badge: 'h-5 w-5' },
  xl: { box: 'h-24 w-24 text-2xl', dot: 'h-4 w-4', badge: 'h-6 w-6' },
  '2xl': { box: 'h-32 w-32 text-4xl', dot: 'h-5 w-5', badge: 'h-7 w-7' },
};

export const avatarGradient = (name = '') => {
  const [a, b] = GRADIENTS[hashString(name.trim().toLowerCase()) % GRADIENTS.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
};

/**
 * Avatar with image, deterministic gradient initials fallback, optional online dot and verified badge.
 * Props: src, name, size (xs|sm|md|lg|xl|2xl), online (bool|undefined), verified, square, className, ring.
 */
export default function Avatar({ src, name = '', size = 'md', online, verified = false, square = false, className = '', ring = true }) {
  const [broken, setBroken] = useState(false);
  const s = SIZES[size] || SIZES.md;
  const shape = square ? 'rounded-xl' : 'rounded-full';
  const ringCls = ring ? 'ring-2 ring-white' : '';
  const showImg = src && !broken;
  return (
    <span className={`relative inline-flex shrink-0 ${s.box} ${className}`}>
      {showImg ? (
        <img src={src} alt={name ? `${name}` : ''} loading="lazy" onError={() => setBroken(true)} className={`h-full w-full object-cover ${shape} ${ringCls} bg-slate-100`} />
      ) : (
        <span
          role="img"
          aria-label={name || 'User'}
          className={`flex h-full w-full select-none items-center justify-center font-display font-semibold tracking-wide text-white ${shape} ${ringCls}`}
          style={{ backgroundImage: avatarGradient(name) }}
        >
          {initials(name) || '?'}
        </span>
      )}
      {online !== undefined && (
        <span
          className={`absolute bottom-0 right-0 rounded-full ring-2 ring-white ${s.dot} ${online ? 'bg-accent-500' : 'bg-slate-300'}`}
          title={online ? 'Online' : 'Offline'}
          aria-label={online ? 'Online' : 'Offline'}
        />
      )}
      {verified && (
        <span className="absolute -right-0.5 -top-0.5 rounded-full bg-white" title="Verified">
          <BadgeCheck className={`${s.badge} fill-accent-500 text-white`} aria-label="Verified" />
        </span>
      )}
    </span>
  );
}

/** Overlapping stack of avatars. people = [{ name, src }] */
export function AvatarGroup({ people = [], max = 4, size = 'sm' }) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <span className="inline-flex items-center -space-x-2">
      {shown.map((p, i) => <Avatar key={`${p.name}-${i}`} src={p.src} name={p.name} size={size} />)}
      {extra > 0 && <span className={`inline-flex ${SIZES[size].box} items-center justify-center rounded-full bg-slate-100 font-semibold text-ink-600 ring-2 ring-white`}>+{extra}</span>}
    </span>
  );
}
