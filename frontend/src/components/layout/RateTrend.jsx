import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Coins, Euro, TrendingDown, TrendingUp } from 'lucide-react';
import api from '../../lib/api';
import { cn } from '../../lib/format';

const DEFAULT_RANGES = [7, 30];
const npr = (v) => Number(v).toLocaleString('en-IN');
const shortDate = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};

function Sparkline({ values, stroke, fill }) {
  const w = 106;
  const h = 32;
  const pad = 3;
  if (values.length < 2) {
    return (
      <div className="flex h-8 w-[106px] shrink-0 items-center justify-center rounded-md border border-dashed border-slate-200 text-[9px] text-slate-400 dark:border-slate-700">
        collecting…
      </div>
    );
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = (w - pad * 2) / (values.length - 1);
  const points = values.map((v, i) => {
    const x = pad + i * step;
    const y = pad + (h - pad * 2) * (1 - (v - min) / span);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const last = points[points.length - 1].split(',');

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Rate trend">
      <polygon points={`${pad},${h - pad} ${points.join(' ')} ${w - pad},${h - pad}`} fill={fill} />
      <polyline points={points.join(' ')} fill="none" stroke={stroke} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="2.25" fill={stroke} />
    </svg>
  );
}

function TrendRow({ icon: Icon, iconClass, label, series, unit, format }) {
  const values = series.map((p) => p.value);
  const first = values[0];
  const latest = values[values.length - 1];
  const delta = values.length > 1 ? latest - first : null;
  const pct = delta != null && first ? (delta / first) * 100 : null;
  const up = delta != null && delta > 0;

  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/50">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Icon size={12} className={iconClass} /> {label}
          </p>
          <p className="mt-0.5 whitespace-nowrap text-sm font-semibold text-slate-800 dark:text-slate-100">
            {values.length ? format(latest) : '—'}
            {unit ? <span className="ml-1 text-[10px] font-normal text-slate-400">{unit}</span> : null}
          </p>
        </div>
        <Sparkline
          values={values}
          stroke={up ? '#10b981' : '#f43f5e'}
          fill={up ? 'rgba(16,185,129,0.12)' : 'rgba(244,63,94,0.12)'}
        />
      </div>
      <div className="mt-1 flex items-center justify-between text-[10px]">
        <span className="text-slate-400">
          {series.length ? `${shortDate(series[0].date)} → ${shortDate(series[series.length - 1].date)}` : 'No history yet'}
        </span>
        {delta != null ? (
          <span className={cn('flex items-center gap-0.5 font-semibold', up ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}>
            {up ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
            {up ? '+' : ''}
            {pct.toFixed(2)}%
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default function RateTrend({ rates, ranges = DEFAULT_RANGES }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(ranges[1]);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open || history || failed) return undefined;
    let alive = true;
    setLoading(true);
    api
      .get('/rates/history', { params: { days: ranges[1] } })
      .then(({ data }) => alive && setHistory(data.points || []))
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [open, history, failed, ranges]);

  if (!rates?.gold && !rates?.fx) return null;

  const points = (history || []).filter((p) => p.date >= sinceKey(days));
  const goldSeries = points.filter((p) => p.gold != null).map((p) => ({ date: p.date, value: p.gold }));
  const eurSeries = points.filter((p) => p.eurNpr != null).map((p) => ({ date: p.date, value: p.eurNpr }));

  return (
    <div className="hidden xl:block" ref={ref}>
      <button
        type="button"
        onClick={() => {
          if (failed) setFailed(false);
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Today's market rates and trend"
        className={cn(
          'flex items-center gap-3 rounded-xl border px-3 py-1.5 text-[11px] shadow-sm transition',
          open
            ? 'border-brand-300 bg-brand-50/70 dark:border-brand-700 dark:bg-brand-500/10'
            : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
        )}
      >
        {rates.gold ? (
          <span className="flex items-center gap-1.5">
            <Coins size={13} className="text-amber-500" />
            <span className="text-slate-400 dark:text-slate-500">Gold</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">NPR {npr(rates.gold.perTola)}</span>
            <span className="text-slate-400 dark:text-slate-500">/tola</span>
          </span>
        ) : null}
        {rates.gold && rates.fx ? <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" /> : null}
        {rates.fx ? (
          <span className="flex items-center gap-1.5">
            <Euro size={13} className="text-sky-500" />
            <span className="text-slate-400 dark:text-slate-500">€1 =</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">NPR {Number(rates.fx.eurNpr).toFixed(2)}</span>
          </span>
        ) : null}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 2, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            role="dialog"
            aria-label="Rate trend"
            className="absolute right-4 top-[60px] z-40 w-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-lift sm:right-6 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-semibold text-slate-800 dark:text-slate-100">Market rates</p>
              <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-800">
                {ranges.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setDays(r)}
                    className={cn(
                      'rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition',
                      days === r
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    )}
                  >
                    {r}D
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-2.5 space-y-2">
              {loading ? (
                <>
                  <div className="h-[76px] animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
                  <div className="h-[76px] animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
                </>
              ) : failed ? (
                <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-[11px] text-slate-500 dark:bg-slate-950/60">
                  Rate history is unavailable right now.
                </p>
              ) : (
                <>
                  <TrendRow
                    icon={Coins}
                    iconClass="text-amber-500"
                    label="Gold"
                    unit="/tola"
                    series={goldSeries}
                    format={(v) => `NPR ${npr(Math.round(v))}`}
                  />
                  <TrendRow
                    icon={Euro}
                    iconClass="text-sky-500"
                    label="Euro"
                    unit="per €1"
                    series={eurSeries}
                    format={(v) => `NPR ${Number(v).toFixed(2)}`}
                  />
                  {goldSeries.length < 2 && eurSeries.length < 2 ? (
                    <p className="text-[10px] leading-relaxed text-slate-400">
                      History builds up as the workspace fetches rates each day.
                    </p>
                  ) : null}
                </>
              )}
            </div>

            <p className="mt-2.5 border-t border-slate-100 pt-2 text-[10px] text-slate-400 dark:border-slate-800">
              Source: FENEGOSIDA · open.er-api.com
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function sinceKey(days) {
  const d = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}
