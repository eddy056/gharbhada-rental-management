import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { todayBs } from '../../lib/bs';

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <div className="min-h-screen mesh-soft">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-[264px]">
        <Topbar onMenu={() => setSidebarOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.21, 1.02, 0.73, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
        <footer className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-2 px-4 pb-6 text-[11px] text-slate-400 sm:flex-row sm:px-6 lg:px-8 dark:text-slate-500">
          <span>GharBhada Rental OS · Built for Nepal</span>
          <span>Bikram Sambat engine · {todayBs()}</span>
        </footer>
      </div>
    </div>
  );
}
