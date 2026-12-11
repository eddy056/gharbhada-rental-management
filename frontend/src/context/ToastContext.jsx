import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const VARIANTS = {
  success: {
    icon: CheckCircle2,
    ring: 'ring-emerald-500/20',
    iconColor: 'text-emerald-500',
    bar: 'bg-emerald-500',
  },
  error: {
    icon: AlertTriangle,
    ring: 'ring-rose-500/20',
    iconColor: 'text-rose-500',
    bar: 'bg-rose-500',
  },
  info: {
    icon: Info,
    ring: 'ring-brand-500/20',
    iconColor: 'text-brand-500',
    bar: 'bg-brand-500',
  },
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const counter = useRef(0);

  const dismiss = useCallback((id) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (type, title, message) => {
      counter.current += 1;
      const id = counter.current;
      setItems((prev) => [...prev.slice(-3), { id, type, title, message }]);
      window.setTimeout(() => dismiss(id), 4600);
      return id;
    },
    [dismiss]
  );

  const toast = useMemo(
    () => ({
      success: (title, message) => push('success', title, message),
      error: (title, message) => push('error', title, message),
      info: (title, message) => push('info', title, message),
      dismiss,
    }),
    [push, dismiss]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[min(92vw,380px)] flex-col gap-2.5">
        <AnimatePresence initial={false}>
          {items.map((t) => {
            const v = VARIANTS[t.type] || VARIANTS.info;
            const Icon = v.icon;
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24, scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className={`pointer-events-auto relative overflow-hidden rounded-2xl bg-white p-3.5 pr-9 shadow-lift ring-1 dark:bg-slate-900 ${v.ring} border border-slate-200/70 dark:border-slate-800`}
              >
                <span className={`absolute inset-y-0 left-0 w-1 ${v.bar}`} />
                <div className="flex gap-3">
                  <Icon size={20} className={`mt-0.5 shrink-0 ${v.iconColor}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{t.title}</p>
                    {t.message ? (
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{t.message}</p>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  className="absolute right-2 top-2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                  aria-label="Dismiss notification"
                >
                  <X size={14} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
