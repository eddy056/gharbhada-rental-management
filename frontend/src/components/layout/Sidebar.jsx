import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BellRing,
  Building2,
  CalendarDays,
  DoorOpen,
  FolderOpen,
  House,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Settings,
  Sparkles,
  HandCoins,
  TrendingUp,
  Users,
  Wallet,
  X,
  History,
} from 'lucide-react';
import Avatar from '../ui/Avatar';
import { cn } from '../../lib/format';
import { formatBsDate, todayBs, BS_MONTH_NAMES_NP } from '../../lib/bs';
import { useAuth } from '../../context/AuthContext';

export const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/properties', label: 'Properties', icon: Building2 },
      { to: '/rooms', label: 'Rooms', icon: DoorOpen },
      { to: '/tenants', label: 'Tenants', icon: Users },
    ],
  },
  {
    label: 'Billing',
    items: [
      { to: '/rent', label: 'Rent ledger', icon: ReceiptText },
      { to: '/payments', label: 'Payments', icon: Wallet },
      { to: '/rent-history', label: 'Rent history', icon: TrendingUp },
      { to: '/reminders', label: 'Reminder center', icon: BellRing },
      { to: '/partners', label: 'Partners', icon: HandCoins, adminOnly: true },
    ],
  },
  {
    label: 'Records',
    items: [
      { to: '/documents', label: 'Documents', icon: FolderOpen },
      { to: '/automation', label: 'Automation log', icon: History },
    ],
  },
  {
    label: 'System',
    items: [{ to: '/settings', label: 'Settings & backup', icon: Settings }],
  },
];

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();
  const bsToday = todayBs();
  const [year, month, day] = bsToday.split('-').map(Number);

  return (
    <>
      {open ? (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm lg:hidden"
          aria-hidden="true"
        />
      ) : null}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col overflow-hidden bg-slate-950 text-slate-300 transition-transform duration-300 ease-out lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-20 h-56 w-56 rounded-full bg-fuchsia-600/15 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-[0.35]" />

        <div className="relative flex h-16 items-center justify-between px-5">
          <NavLink to="/dashboard" className="flex items-center gap-2.5" onClick={onClose}>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 via-brand-500 to-violet-600 text-white shadow-glow">
              <House size={18} strokeWidth={2.4} />
            </span>
            <span>
              <span className="block text-[15px] font-bold leading-none tracking-tight text-white">GharBhada</span>
              <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Rental OS
              </span>
            </span>
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="relative mt-3 flex-1 space-y-6 overflow-y-auto px-3 pb-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-600">{group.label}</p>
              <div className="space-y-0.5">
                {group.items
                  .filter((item) => !item.adminOnly || user?.role === 'admin')
                  .map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      cn(
                        'nav-item group',
                        isActive
                          ? 'text-white'
                          : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive ? (
                          <motion.span
                            layoutId="sidebar-active"
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-500/90 to-violet-600/80 shadow-[0_8px_24px_-10px_rgba(99,102,241,.9)]"
                          />
                        ) : null}
                        <item.icon
                          size={17}
                          strokeWidth={2}
                          className={cn('relative z-10 shrink-0', !isActive && 'text-slate-500 group-hover:text-slate-300')}
                        />
                        <span className="relative z-10">{item.label}</span>
                      </>
                    )}
                  </NavLink>
                  ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="relative mx-3 mb-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <CalendarDays size={13} className="text-brand-300" /> Today in Bikram Sambat
          </div>
          <p className="mt-1.5 text-sm font-semibold text-white">
            {day} {formatBsDate(bsToday, 'MMMM')} {year}
          </p>
          <p className="font-np text-xs text-slate-400">
            {BS_MONTH_NAMES_NP[month - 1]} {day}, {year}
          </p>
        </div>

        <div className="relative border-t border-white/5 p-3">
          <div className="flex items-center gap-2.5 rounded-xl p-1.5">
            <Avatar name={user?.name || 'User'} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-white">{user?.name}</p>
              <p className="truncate text-[11px] capitalize text-slate-500">{user?.role || 'admin'}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-rose-400"
            >
              <LogOut size={16} />
            </button>
          </div>
          <div className="mt-2 flex items-center gap-1 px-1.5 text-[10px] font-medium text-slate-600">
            <Sparkles size={10} />
            BS 2000–2100 date engine
          </div>
        </div>
      </aside>
    </>
  );
}
