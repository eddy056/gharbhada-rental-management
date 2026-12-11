import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import AnimatedNumber from './AnimatedNumber';
import { cn } from '../../lib/format';

const TONES = {
  brand: 'from-brand-500 to-violet-500 shadow-brand-500/25',
  emerald: 'from-emerald-500 to-teal-500 shadow-emerald-500/25',
  amber: 'from-amber-500 to-orange-500 shadow-amber-500/25',
  rose: 'from-rose-500 to-pink-500 shadow-rose-500/25',
  sky: 'from-sky-500 to-cyan-500 shadow-sky-500/25',
  violet: 'from-violet-500 to-fuchsia-500 shadow-violet-500/25',
  slate: 'from-slate-600 to-slate-800 shadow-slate-500/25',
};

export default function StatCard({
  label,
  value,
  format,
  icon: Icon,
  tone = 'brand',
  hint,
  delta,
  deltaLabel,
  delay = 0,
}) {
  const positive = Number(delta) >= 0;
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.21, 1.02, 0.73, 1] }}
      className="card card-hover group relative overflow-hidden p-5"
    >
      <div className="absolute -right-6 -top-8 h-24 w-24 rounded-full bg-gradient-to-br from-slate-100 to-transparent opacity-70 blur-2xl transition group-hover:from-brand-100 dark:from-slate-800 dark:group-hover:from-brand-500/20" />
      <div className="relative flex items-start justify-between">
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            <AnimatedNumber value={value} format={format} />
          </p>
        </div>
        <span
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg',
            TONES[tone]
          )}
        >
          {Icon ? <Icon size={20} strokeWidth={2.1} /> : null}
        </span>
      </div>
      <div className="relative mt-3 flex items-center gap-2 text-xs">
        {delta !== undefined && delta !== null ? (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold',
              positive
                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
                : 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
            )}
          >
            {positive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {Math.abs(Number(delta))}%
          </span>
        ) : null}
        <span className="truncate text-slate-400 dark:text-slate-500">{deltaLabel || hint}</span>
      </div>
    </motion.div>
  );
}
