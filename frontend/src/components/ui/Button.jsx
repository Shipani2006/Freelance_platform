import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-navy-800 text-white shadow-sm hover:bg-navy-900 active:bg-navy-950 focus-visible:ring-navy-300',
  accent: 'bg-accent-600 text-white shadow-sm hover:bg-accent-700 active:bg-accent-800 focus-visible:ring-accent-200',
  secondary: 'bg-white text-ink-700 border border-slate-300 shadow-sm hover:bg-slate-50 hover:border-slate-400 focus-visible:ring-slate-200',
  outline: 'border border-navy-200 bg-transparent text-navy-800 hover:bg-navy-50 focus-visible:ring-navy-100',
  danger: 'bg-red-600 text-white shadow-sm hover:bg-red-700 focus-visible:ring-red-200',
  'danger-ghost': 'text-red-600 hover:bg-red-50 focus-visible:ring-red-100',
  ghost: 'text-ink-600 hover:bg-slate-100 hover:text-ink-900 focus-visible:ring-slate-200',
  white: 'bg-white text-navy-900 shadow-sm hover:bg-navy-50 focus-visible:ring-white/40',
  'ghost-light': 'text-white/90 border border-white/25 hover:bg-white/10 hover:text-white focus-visible:ring-white/30',
  link: 'text-navy-600 hover:underline underline-offset-2 px-0 py-0',
};
const SIZES = {
  xs: 'h-7 px-2.5 text-xs gap-1.5',
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2',
  xl: 'h-14 px-7 text-base gap-2.5',
};
const ICON_ONLY = { xs: 'h-7 w-7', sm: 'h-8 w-8', md: 'h-10 w-10', lg: 'h-12 w-12', xl: 'h-14 w-14' };

/**
 * Button / link-button.
 * Props: variant, size (xs|sm|md|lg|xl), loading, icon, iconRight, to (router link), href (external), full, iconOnly (aria-label required).
 */
export default function Button({
  variant = 'primary', size = 'md', loading = false, icon: Icon, iconRight: IconRight, to, href, full = false, iconOnly = false,
  className = '', children, disabled, type = 'button', ...rest
}) {
  const sizing = variant === 'link' ? 'gap-1.5' : iconOnly ? `${ICON_ONLY[size] || ICON_ONLY.md} justify-center` : (SIZES[size] || SIZES.md);
  const cls = `inline-flex select-none items-center justify-center whitespace-nowrap rounded-lg font-semibold transition duration-150 focus:outline-none ${variant === 'link' ? '' : 'active:scale-[.97]'} focus-visible:ring-4 disabled:pointer-events-none disabled:opacity-55 aria-disabled:pointer-events-none aria-disabled:opacity-55 ${VARIANTS[variant] || VARIANTS.primary} ${sizing} ${full ? 'w-full' : ''} ${className}`;
  const iconCls = size === 'lg' || size === 'xl' ? 'h-5 w-5' : 'h-4 w-4';
  const content = (
    <>
      {loading ? <Loader2 className={`${iconCls} animate-spin`} aria-hidden="true" /> : Icon && <Icon className={`${iconCls} shrink-0`} aria-hidden="true" />}
      {children}
      {IconRight && !loading && <IconRight className={`${iconCls} shrink-0`} aria-hidden="true" />}
    </>
  );
  if (to) return <Link to={to} className={cls} aria-disabled={disabled || undefined} {...rest}>{content}</Link>;
  if (href) return <a href={href} className={cls} target="_blank" rel="noreferrer" {...rest}>{content}</a>;
  return <button type={type} className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>{content}</button>;
}
