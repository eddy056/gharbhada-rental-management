import { useId } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/format';

export default function Segmented({ options, value, onChange, className, size = 'md' }) {
  const layoutId = useId();
  return (
    <div
      className={cn(
        'no-scrollbar inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative flex shrink-0 items-center gap-1.5 rounded-lg font-semibold transition-colors',
              size === 'sm' ? 'px-2.5 py-1.5 text-[12px]' : 'px-3 py-1.5 text-[13px]',
              active ? 'text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            )}
          >
            {active ? (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                className="absolute inset-0 rounded-lg bg-white shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-800 dark:ring-white/5"
              />
            ) : null}
            <span className="relative z-10 flex items-center gap-1.5">
              {opt.icon ? <opt.icon size={13} /> : null}
              {opt.label}
              {opt.count !== undefined ? (
                <span
                  className={cn(
                    'rounded-md px-1.5 py-px text-[10px] font-bold',
                    active
                      ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300'
                      : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  )}
                >
                  {opt.count}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
