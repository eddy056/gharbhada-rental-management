import { useCallback, useEffect, useMemo, useState } from 'react';
import { BellRing, CheckCircle2, MessageCircle, Phone, SearchX, TriangleAlert, Wallet } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import { TableSkeleton } from '../components/ui/Skeleton';
import SearchInput from '../components/ui/SearchInput';
import Badge, { StatusBadge } from '../components/ui/Badge';
import Avatar from '../components/ui/Avatar';
import Segmented from '../components/ui/Segmented';
import { Field, Select } from '../components/ui/Field';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { cn, npr } from '../lib/format';
import { formatBsShort, periodLabel } from '../lib/bs';

export default function Reminders() {
  const [data, setData] = useState(null);
  const [options, setOptions] = useState({ properties: [] });
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('all');
  const [property, setProperty] = useState('');
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('all');
  const [preparing, setPreparing] = useState(null);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get('/reminders', { params: property ? { property } : {} });
      setData(res);
    } catch (err) {
      toast.error('Could not load reminders', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [property, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api
      .get('/dashboard/filter-options')
      .then(({ data: res }) => setOptions(res))
      .catch(() => {});
  }, []);

  const rows = useMemo(() => {
    if (!data?.rows) return [];
    const q = search.trim().toLowerCase();
    return data.rows.filter((r) => {
      if (month !== 'all' && r.period !== month) return false;
      if (status === 'overdue' && r.daysOverdue <= 0) return false;
      if (status === 'open' && r.daysOverdue > 0) return false;
      if (!q) return true;
      return (
        r.tenantName.toLowerCase().includes(q) ||
        String(r.phone || '').includes(q) ||
        String(r.roomNumber || '').toLowerCase().includes(q)
      );
    });
  }, [data, status, search, month]);

  const months = useMemo(
    () => [...new Set((data?.rows || []).map((r) => r.period))].sort().reverse(),
    [data]
  );

  const markPrepared = async (row) => {
    setPreparing(row._id);
    try {
      await api.post(`/reminders/${row._id}/prepared`, { message: row.message, channel: 'whatsapp' });
      setData((prev) => ({
        ...prev,
        rows: prev.rows.map((r) => (r._id === row._id ? { ...r, reminderStatus: 'prepared' } : r)),
      }));
      toast.info('Reminder logged', `WhatsApp reminder prepared for ${row.tenantName}.`);
    } catch (err) {
      toast.error('Could not log reminder', getErrorMessage(err));
    } finally {
      setPreparing(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Follow-up"
        title="Reminder center"
        subtitle="Unpaid and overdue bills with pre-filled WhatsApp messages — no bots, just click-to-chat."
        icon={BellRing}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Outstanding total', value: npr(data?.totals?.outstanding || 0), icon: Wallet, tone: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300' },
          { label: 'Overdue bills', value: data?.counts?.overdue || 0, icon: TriangleAlert, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300', raw: true },
          { label: 'Open bills', value: data?.counts?.open || 0, icon: BellRing, tone: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300', raw: true },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-3 p-4">
            <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', s.tone)}>
              <s.icon size={18} />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{s.label}</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white">{s.raw ? s.value : s.value}</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'All open', count: data?.counts?.total || 0 },
            { value: 'overdue', label: 'Overdue', count: data?.counts?.overdue || 0 },
            { value: 'open', label: 'Not due yet', count: data?.counts?.open || 0 },
          ]}
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search tenant, phone, room…" />
          <Select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-9 py-0 text-[13px] sm:w-44"
            aria-label="Filter by BS month"
          >
            <option value="all">All BS months</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {periodLabel(m).en}
              </option>
            ))}
          </Select>
          <Field className="sm:w-48">
            <Select
              value={property}
              onChange={(e) => setProperty(e.target.value)}
              className="h-9 py-0 text-[13px]"
              aria-label="Filter by property"
            >
              <option value="">All properties</option>
              {options.properties.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={search ? SearchX : CheckCircle2}
            title={search ? 'No matching reminders' : 'Nothing to chase 🎉'}
            description="Every bill is settled, or no bill matches this filter."
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((row) => (
              <div key={row._id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={row.tenantName} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-semibold text-slate-900 dark:text-white">{row.tenantName}</p>
                      <StatusBadge status={row.status} />
                      {row.reminderStatus === 'prepared' ? <Badge tone="brand">Remembered</Badge> : null}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {row.propertyName} · Room {row.roomNumber} · {row.tenantCode}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                      <span>{row.periodLabelEn}</span>
                      <span>Due {formatBsShort(row.dueDateBs)} BS</span>
                      {row.daysOverdue > 0 ? (
                        <span className="font-semibold text-rose-500">{row.daysOverdue} days overdue</span>
                      ) : null}
                      {row.phone ? <span className="flex items-center gap-1"><Phone size={10} /> {row.phone}</span> : null}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Outstanding</p>
                    <p className="text-[14px] font-bold text-rose-600 dark:text-rose-400">{npr(row.outstanding)}</p>
                    <p className="text-[10px] text-slate-400">of {npr(row.totalDue)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={row.whatsappUrl || undefined}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => markPrepared(row)}
                      className={cn(
                        'inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12px] font-semibold text-white transition',
                        row.whatsappUrl ? 'bg-emerald-600 hover:bg-emerald-700' : 'pointer-events-none bg-slate-300'
                      )}
                    >
                      <MessageCircle size={14} />
                      {preparing === row._id ? 'Logging…' : 'WhatsApp'}
                    </a>
                    {row.phone ? (
                      <a
                        href={`tel:${row.phone}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-[12px] font-semibold text-slate-600 transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Phone size={14} /> Call
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <p className="flex items-start gap-2 rounded-xl border border-slate-200/70 bg-white/60 p-3 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
        <MessageCircle size={13} className="mt-0.5 shrink-0 text-emerald-500" />
        WhatsApp links open your own WhatsApp with a polite, pre-filled message. No unofficial bots or background
        sending are used — each “prepared” action is recorded in the automation log.
      </p>
    </div>
  );
}
