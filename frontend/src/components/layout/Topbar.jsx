import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CalendarDays,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  UserRound,
} from 'lucide-react';
import Avatar from '../ui/Avatar';
import RateTrend from './RateTrend';
import { NAV_GROUPS } from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatBsDate, todayBs, BS_MONTH_NAMES_NP } from '../../lib/bs';
import api from '../../lib/api';
import { cn } from '../../lib/format';

const TITLES = {
  '/dashboard': 'Dashboard',
  '/partners': 'Partners',
  '/properties': 'Properties',
  '/rooms': 'Rooms',
  '/tenants': 'Tenants',
  '/rent': 'Rent ledger',
  '/payments': 'Payments',
  '/rent-history': 'Rent history',
  '/reminders': 'Reminder center',
  '/documents': 'Documents',
  '/automation': 'Automation log',
  '/settings': 'Settings & backup',
};

export default function Topbar({ onMenu }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [rates, setRates] = useState(null);
  const menuRef = useRef(null);

  const bsToday = todayBs();
  const [year, month, day] = bsToday.split('-').map(Number);
  const title = TITLES[location.pathname] || 'GharBhada';
  const currentGroup = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.to === location.pathname);

  useEffect(() => {
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let alive = true;
    api
      .get('/rates/today')
      .then(({ data }) => alive && setRates(data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/70">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenu}
          className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 lg:hidden dark:hover:bg-slate-800 dark:hover:text-white"
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
            <span>Workspace</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="truncate text-slate-500 dark:text-slate-400">{currentGroup?.label || title}</span>
          </div>
          <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</p>
        </div>

        <div className="hidden items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-xs shadow-sm md:flex dark:border-slate-800 dark:bg-slate-900">
          <CalendarDays size={14} className="text-brand-500" />
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {formatBsDate(bsToday, 'DD MMMM YYYY')}
          </span>
          <span className="font-np text-slate-400 dark:text-slate-500">
            {BS_MONTH_NAMES_NP[month - 1]} {day}
          </span>
        </div>

        <RateTrend rates={rates} />

        <Link
          to="/reminders"
          className="relative rounded-xl border border-transparent p-2 text-slate-500 transition hover:border-slate-200 hover:bg-white hover:text-slate-800 dark:hover:border-slate-800 dark:hover:bg-slate-900 dark:hover:text-white"
          title="Rent reminders"
        >
          <Bell size={18} />
        </Link>

        <button
          type="button"
          onClick={toggle}
          className="rounded-xl border border-transparent p-2 text-slate-500 transition hover:border-slate-200 hover:bg-white hover:text-slate-800 dark:hover:border-slate-800 dark:hover:bg-slate-900 dark:hover:text-white"
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2 rounded-xl p-1 pr-1.5 transition hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Avatar name={user?.name || 'User'} size="sm" />
            <span className="hidden text-left sm:block">
              <span className="block max-w-[120px] truncate text-[12px] font-semibold text-slate-800 dark:text-slate-100">
                {user?.name}
              </span>
              <span className="block text-[10px] capitalize text-slate-400">{user?.role}</span>
            </span>
            <ChevronDown size={14} className={cn('hidden text-slate-400 transition sm:block', menuOpen && 'rotate-180')} />
          </button>

          <AnimatePresence>
            {menuOpen ? (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lift dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-2.5 py-2.5 dark:bg-slate-950/60">
                  <Avatar name={user?.name || 'User'} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-white">{user?.name}</p>
                    <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                  </div>
                </div>
                <div className="mt-1 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => navigate('/settings')}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <UserRound size={15} /> My profile
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/settings')}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <Settings size={15} /> Settings
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    <LogOut size={15} /> Sign out
                  </button>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
