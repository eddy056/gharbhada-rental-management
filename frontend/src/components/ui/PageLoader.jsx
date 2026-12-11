import { motion } from 'framer-motion';
import { House } from 'lucide-react';

export default function PageLoader({ label = 'Loading workspace…' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-950">
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 text-white shadow-glow"
      >
        <House size={28} />
        <span className="absolute inset-0 animate-pulse-ring rounded-2xl" />
      </motion.div>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.15 }}
        className="text-sm font-medium text-slate-500 dark:text-slate-400"
      >
        {label}
      </motion.p>
    </div>
  );
}
