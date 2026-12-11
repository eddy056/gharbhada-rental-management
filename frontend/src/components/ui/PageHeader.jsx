import { motion } from 'framer-motion';

export default function PageHeader({ eyebrow, title, subtitle, action, icon: Icon }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="flex items-start gap-3.5">
        {Icon ? (
          <span className="mt-0.5 hidden h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500/10 to-violet-500/10 text-brand-600 ring-1 ring-brand-500/10 sm:flex dark:text-brand-300">
            <Icon size={21} />
          </span>
        ) : null}
        <div>
          {eyebrow ? (
            <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-500 dark:text-brand-400">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-slate-900 sm:text-[26px] dark:text-white">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">{subtitle}</p>
          ) : null}
        </div>
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </motion.div>
  );
}
