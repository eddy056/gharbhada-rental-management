import { avatarGradient, cn, initials } from '../../lib/format';

const SIZES = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-base',
};

export default function Avatar({ name, size = 'sm', className, ring = false }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-semibold text-white shadow-sm',
        avatarGradient(name),
        SIZES[size],
        ring && 'ring-2 ring-white dark:ring-slate-900',
        className
      )}
      title={name}
    >
      {initials(name) || '?'}
    </span>
  );
}
