import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarDays,
  Eye,
  EyeOff,
  House,
  Lock,
  Mail,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import Button from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../lib/api';
import { formatBsDate, todayBs } from '../lib/bs';

const FEATURES = [
  { icon: CalendarDays, title: 'Bikram Sambat native', text: 'Bills, due dates and reminders all in BS.' },
  { icon: ReceiptText, title: 'Rent ledger that adds up', text: 'Arrears and partial payments tracked automatically.' },
  { icon: ShieldCheck, title: 'Your data, your rules', text: 'Self-hostable MERN stack on free tiers.' },
];

export default function Login() {
  const { login, register, isAuthenticated } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const user = await login(form.email.trim(), form.password);
        toast.success('Welcome back', `${user.name} signed in successfully.`);
      } else {
        const user = await register(form);
        toast.success('Setup complete', `Administrator ${user.name} created.`);
      }
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      toast.error(mode === 'login' ? 'Sign in failed' : 'Setup failed', message);
    } finally {
      setLoading(false);
    }
  };

  const bsToday = todayBs();

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden mesh-hero p-12 lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-20" />
        <div className="pointer-events-none absolute -left-24 top-1/3 h-72 w-72 animate-float-slow rounded-full bg-brand-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 bottom-10 h-64 w-64 animate-float-slow rounded-full bg-fuchsia-500/20 blur-3xl [animation-delay:3s]" />

        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-white/20 backdrop-blur">
            <House size={22} strokeWidth={2.4} />
          </span>
          <div>
            <p className="text-lg font-bold tracking-tight text-white">GharBhada</p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Rental OS</p>
          </div>
        </div>

        <div className="relative mt-auto max-w-xl pb-4">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-200 backdrop-blur">
            <Sparkles size={12} /> Built for Nepali landlords
          </div>
          <h1 className="text-balance text-[40px] font-extrabold leading-[1.08] tracking-tight text-white">
            Rent collected on time,
            <span className="block bg-gradient-to-r from-brand-300 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent">
              every Bikram Sambat month.
            </span>
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-slate-300/90">
            Properties, rooms, tenants and rent receipts in one calm workspace — with dues written in BS, exactly how
            your tenants think.
          </p>

          <div className="mt-8 grid gap-3">
            {FEATURES.map((f, idx) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + idx * 0.08, duration: 0.4 }}
                className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur-sm"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/20 text-brand-200">
                  <f.icon size={17} />
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-white">{f.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{f.text}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="relative mt-10 flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <BadgeCheck size={13} className="text-emerald-400" /> BS 2000–2100 verified conversions
          </span>
          <span>
            Today · {formatBsDate(bsToday, 'DD MMMM YYYY')}
          </span>
        </div>
      </div>

      {/* Form panel */}
      <div className="relative flex items-center justify-center bg-slate-50 px-5 py-12 dark:bg-slate-950">
        <div className="pointer-events-none absolute inset-0 mesh-soft dark:opacity-40" />
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.21, 1.02, 0.73, 1] }}
          className="relative w-full max-w-[420px]"
        >
          <div className="mb-7 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-600 text-white shadow-glow">
              <House size={19} />
            </span>
            <div>
              <p className="text-base font-bold text-slate-900 dark:text-white">GharBhada</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Rental OS</p>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-lift sm:p-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-6">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {mode === 'login' ? 'Sign in to your workspace' : 'Create the admin account'}
              </h2>
              <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                {mode === 'login'
                  ? 'Manage today’s collections and see who is overdue.'
                  : 'This first account becomes the system administrator.'}
              </p>
            </div>

            <form onSubmit={submit} className="space-y-4">
              {mode === 'register' ? (
                <Field label="Full name" htmlFor="name">
                  <div className="relative">
                    <UserRound size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="name"
                      value={form.name}
                      onChange={set('name')}
                      placeholder="Suman Shrestha"
                      className="pl-10"
                      autoComplete="name"
                      required
                    />
                  </div>
                </Field>
              ) : null}

              <Field label="Email address" htmlFor="email">
                <div className="relative">
                  <Mail size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="email"
                    type="email"
                    value={form.email}
                    onChange={set('email')}
                    placeholder="you@example.com"
                    className="pl-10"
                    autoComplete="email"
                    required
                  />
                </div>
              </Field>

              <Field label="Password" htmlFor="password">
                <div className="relative">
                  <Lock size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={set('password')}
                    placeholder={mode === 'register' ? 'At least 6 characters' : '••••••••'}
                    className="pl-10 pr-10"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </Field>

              {mode === 'register' ? (
                <Field label="Phone (optional)" htmlFor="phone">
                  <Input id="phone" value={form.phone} onChange={set('phone')} placeholder="98XXXXXXXX" autoComplete="tel" />
                </Field>
              ) : null}

              {error ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400">
                  {error}
                </div>
              ) : null}

              <Button type="submit" size="lg" loading={loading} iconRight={ArrowRight} className="w-full">
                {mode === 'login' ? 'Sign in' : 'Create workspace'}
              </Button>
            </form>

            <div className="mt-5 border-t border-slate-100 pt-4 text-center text-[13px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
              {mode === 'login' ? (
                <>
                  First time here?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                    className="font-semibold text-brand-600 transition hover:text-brand-700 dark:text-brand-400"
                  >
                    Create the admin account
                  </button>
                </>
              ) : (
                <>
                  Already set up?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className="font-semibold text-brand-600 transition hover:text-brand-700 dark:text-brand-400"
                  >
                    Sign in instead
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-slate-200/70 bg-white/60 p-3 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
            <Building2 size={14} className="mt-0.5 shrink-0 text-brand-500" />
            <p>
              Demo data? Run <code className="rounded bg-slate-100 px-1 py-0.5 text-[10px] dark:bg-slate-800">npm run seed</code>{' '}
              in the backend, then sign in with the seeded admin — default{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">admin@rental.local</span> /{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">admin123</span>, or your own
              ADMIN_EMAIL / ADMIN_PASSWORD from backend/.env.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
