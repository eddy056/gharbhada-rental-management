import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarClock,
  CircleDollarSign,
  DoorOpen,
  Droplets,
  HandCoins,
  LayoutDashboard,
  Plus,
  ReceiptText,
  RefreshCw,
  TrendingUp,
  TriangleAlert,
  Users,
  Wallet,
  Wand2,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import Card, { CardHeader } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Avatar from '../components/ui/Avatar';
import Badge from '../components/ui/Badge';
import { PageSkeleton } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../lib/api';
import { cn, compactNpr, METHOD_LABELS, npr, timeAgo } from '../lib/format';
import { currentPeriod, formatBsShort, greeting, relativeBsLabel, shiftPeriod, todayBs } from '../lib/bs';
import { Field, Select } from '../components/ui/Field';

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
          <span className="h-2 w-2 rounded-full" style={{ background: p.fill || p.color || p.stroke }} />
          <span className="capitalize text-slate-500 dark:text-slate-400">{p.dataKey}</span>
          <span className="ml-auto font-semibold">{npr(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [options, setOptions] = useState({ properties: [], rooms: [], tenants: [] });
  const [loading, setLoading] = useState(true);
  const [property, setProperty] = useState('');
  const [room, setRoom] = useState('');
  const [tenant, setTenant] = useState('');
  const [period, setPeriod] = useState('');
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const params = {};
        if (property) params.property = property;
        if (room) params.room = room;
        if (tenant) params.tenant = tenant;
        if (period) params.period = period;
        const res = await api.get('/dashboard/summary', { params });
        setData(res.data);
      } catch (err) {
        toast.error('Could not load dashboard', getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [property, room, tenant, period, toast]
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api
      .get('/dashboard/filter-options')
      .then(({ data: res }) => setOptions(res))
      .catch(() => {});
  }, []);

  const statusBars = useMemo(() => {
    if (!data) return [];
    const c = data.counts;
    const total = Math.max(c.total, 1);
    return [
      { label: 'Paid', value: c.paid, color: 'bg-emerald-500' },
      { label: 'Partial', value: c.partial, color: 'bg-sky-500' },
      { label: 'Unpaid', value: c.unpaid, color: 'bg-amber-500' },
      { label: 'Overdue', value: c.overdue, color: 'bg-rose-500' },
    ].map((row) => ({ ...row, pct: Math.round((row.value / total) * 100) }));
  }, [data]);

  if (loading && !data) return <PageSkeleton />;
  if (!data) return null;

  const s = data.stats;

  if (s.properties === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow={`Bikram Sambat · ${formatBsShort(todayBs())}`}
          title={`${greeting()}, ${user?.name?.split(' ')[0] || 'there'} 👋`}
          subtitle="Your workspace is ready. Add your first property to start billing rent in Bikram Sambat."
          icon={LayoutDashboard}
        />
        <Card className="overflow-hidden">
          <div className="relative overflow-hidden mesh-hero px-6 py-10 text-center sm:px-12">
            <div className="pointer-events-none absolute inset-0 grid-lines opacity-20" />
            <span className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-white/20">
              <Building2 size={26} />
            </span>
            <h2 className="relative mt-4 text-xl font-bold text-white">Let’s set up GharBhada</h2>
            <p className="relative mx-auto mt-2 max-w-md text-sm text-slate-300">
              Add a property, create rooms, then register tenants — historical BS bills generate automatically.
            </p>
          </div>
          <div className="grid gap-4 p-6 sm:grid-cols-3">
            {[
              { n: '01', t: 'Add a property', d: 'The building you manage rent for.', to: '/properties', icon: Building2 },
              { n: '02', t: 'Create rooms', d: 'Rent amount and deposit per unit.', to: '/rooms', icon: DoorOpen },
              { n: '03', t: 'Register tenants', d: 'Preview and generate BS rent history.', to: '/tenants', icon: Users },
            ].map((step) => (
              <Link
                key={step.n}
                to={step.to}
                className="group rounded-2xl border border-slate-200 p-4 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-soft dark:border-slate-800 dark:hover:border-brand-700"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
                    <step.icon size={17} />
                  </span>
                  <span className="text-[11px] font-bold text-slate-300 dark:text-slate-600">{step.n}</span>
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-white">{step.t}</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{step.d}</p>
                <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400">
                  Start <ArrowRight size={12} className="transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${data.label.en} · ${formatBsShort(todayBs())}`}
        title={`${greeting()}, ${user?.name?.split(' ')[0] || 'there'} 👋`}
        subtitle={`Live rent, water and collection status${
          data.filters.tenant
            ? ` for ${data.filters.tenant.name}`
            : data.filters.property
              ? ` for ${data.filters.property.name}`
              : ` across ${s.properties} properties`
        }.`}
        icon={LayoutDashboard}
        action={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={() => load()} loading={loading}>
              Refresh
            </Button>
            <Button icon={Wand2} onClick={() => navigate('/rent')}>
              Rent ledger
            </Button>
          </>
        }
      />

      <Card className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-end">
        <Field label="BS month" className="sm:w-52">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPeriod(shiftPeriod(data.period, -1))}
              className="h-10 rounded-xl border border-slate-200 px-2 text-slate-500 transition hover:text-brand-600 dark:border-slate-700"
              aria-label="Previous month"
            >
              ‹
            </button>
            <div className="flex h-10 flex-1 items-center justify-center rounded-xl bg-slate-50 text-[13px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {data.label.en}
            </div>
            <button
              type="button"
              onClick={() => setPeriod(shiftPeriod(data.period, 1))}
              className="h-10 rounded-xl border border-slate-200 px-2 text-slate-500 transition hover:text-brand-600 dark:border-slate-700"
              aria-label="Next month"
            >
              ›
            </button>
          </div>
        </Field>
        <Field label="Property" className="sm:w-52">
          <Select
            value={property}
            onChange={(e) => {
              setProperty(e.target.value);
              setRoom('');
            }}
            className="h-10 py-0 text-[13px]"
          >
            <option value="">All properties</option>
            {options.properties.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Room" className="sm:w-40">
          <Select value={room} onChange={(e) => setRoom(e.target.value)} className="h-10 py-0 text-[13px]">
            <option value="">All rooms</option>
            {options.rooms
              .filter((r) => !property || String(r.property) === property)
              .map((r) => (
                <option key={r._id} value={r._id}>
                  Room {r.roomNumber}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Tenant" className="sm:w-52">
          <Select value={tenant} onChange={(e) => setTenant(e.target.value)} className="h-10 py-0 text-[13px]">
            <option value="">All tenants</option>
            {options.tenants
              .filter((t) => !property || String(t.property) === property)
              .map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name}
                </option>
              ))}
          </Select>
        </Field>
        <div className="flex-1" />
        <div className="flex flex-wrap items-center gap-2 pb-0.5">
          {period && period !== currentPeriod() ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPeriod('');
                setProperty('');
                setRoom('');
                setTenant('');
              }}
            >
              Reset filters
            </Button>
          ) : null}
          <Badge tone="brand" dot>
            {data.pendingGeneration.count > 0
              ? `${data.pendingGeneration.count} tenants pending bills`
              : 'All active tenants billed'}
          </Badge>
        </div>
      </Card>

      {data.pendingGeneration.count > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-brand-200/70 bg-brand-50/70 px-4 py-3 sm:flex-row sm:items-center dark:border-brand-500/20 dark:bg-brand-500/10">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-600 dark:bg-brand-500/20 dark:text-brand-300">
            <ReceiptText size={17} />
          </span>
          <div className="flex-1">
            <p className="text-[13px] font-semibold text-brand-900 dark:text-brand-200">
              {data.pendingGeneration.count} active tenants are not billed for {data.label.en}
            </p>
            <p className="text-xs text-brand-700/80 dark:text-brand-300/80">
              Expected {npr(data.pendingGeneration.totals.total)} — preview then generate in one click.
            </p>
          </div>
          <Link
            to="/rent"
            className="inline-flex items-center gap-1.5 self-start rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-brand-700 sm:self-auto"
          >
            Generate <ArrowRight size={13} />
          </Link>
        </div>
      ) : s.overdueBills > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-rose-200/70 bg-rose-50/70 px-4 py-3 sm:flex-row sm:items-center dark:border-rose-500/20 dark:bg-rose-500/10">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
            <TriangleAlert size={17} />
          </span>
          <div className="flex-1">
            <p className="text-[13px] font-semibold text-rose-800 dark:text-rose-300">
              {s.overdueBills} overdue bill{s.overdueBills > 1 ? 's' : ''} worth {npr(s.overdueAmount)}
            </p>
            <p className="text-xs text-rose-600/80 dark:text-rose-400/80">
              Prepare polite WhatsApp reminders from the reminder center.
            </p>
          </div>
          <Link
            to="/reminders"
            className="inline-flex items-center gap-1.5 self-start rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 sm:self-auto"
          >
            Open reminders <ArrowRight size={13} />
          </Link>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={`Collected · ${data.label.en.split(' ')[0]}`}
          value={s.collected}
          format={(v) => npr(v)}
          icon={HandCoins}
          tone="emerald"
          deltaLabel={`${s.collectionRate}% of ${compactNpr(s.expectedIncome)} billed`}
        />
        <StatCard
          label="Outstanding balance"
          value={s.outstanding}
          format={(v) => npr(v)}
          icon={CircleDollarSign}
          tone="rose"
          deltaLabel={`${data.counts.overdue} overdue · ${data.counts.unpaid} unpaid bills`}
          delay={0.05}
        />
        <StatCard
          label="Rooms occupied"
          value={s.occupiedRooms}
          format={(v) => Math.round(v)}
          icon={DoorOpen}
          tone="brand"
          deltaLabel={`${s.vacantRooms} vacant · ${s.maintenanceRooms} maintenance of ${s.rooms}`}
          delay={0.1}
        />
        <StatCard
          label="Active tenants"
          value={s.activeTenants}
          format={(v) => Math.round(v)}
          icon={Users}
          tone="violet"
          deltaLabel={`${data.counts.paid} paid · ${data.counts.partial} partial this month`}
          delay={0.15}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Expected rent', value: npr(s.expectedRent), icon: ReceiptText },
          { label: 'Expected water', value: npr(s.expectedWater), icon: Droplets },
          { label: 'Expected total', value: npr(s.expectedIncome), icon: Wallet },
        ].map((row) => (
          <Card key={row.label} className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <row.icon size={15} />
              </span>
              <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">{row.label}</span>
            </div>
            <span className="text-[13px] font-bold text-slate-900 dark:text-white">{row.value}</span>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Collection vs outstanding history"
            subtitle="Billed and collected across the last six BS months"
            icon={TrendingUp}
            action={
              <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-brand-500" /> Collected
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full border border-dashed border-slate-400" /> Billed
                </span>
              </div>
            }
          />
          <div className="h-[268px] px-1 pb-3 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.trend} margin={{ top: 6, right: 18, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="collectedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" opacity={0.6} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} dy={6} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                  width={44}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#cbd5e1', strokeDasharray: '4 4' }} />
                <Area type="monotone" dataKey="expected" stroke="#cbd5e1" strokeDasharray="5 5" strokeWidth={1.5} fill="transparent" />
                <Area
                  type="monotone"
                  dataKey="collected"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  fill="url(#collectedFill)"
                  activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Bill status" subtitle={`${data.counts.total} bills in ${data.label.en}`} icon={ReceiptText} />
          <div className="space-y-3 px-5 pb-5 pt-3">
            {statusBars.map((bar) => (
              <div key={bar.label}>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-600 dark:text-slate-300">{bar.label}</span>
                  <span className="font-semibold text-slate-500">
                    {bar.value} · {bar.pct}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className={cn('h-full rounded-full transition-all duration-700', bar.color)} style={{ width: `${bar.pct}%` }} />
                </div>
              </div>
            ))}
            <Link
              to="/rent"
              className="mt-2 flex items-center justify-between rounded-xl border border-dashed border-slate-200 px-3 py-2.5 text-[12px] font-semibold text-slate-500 transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:text-slate-400"
            >
              Open rent ledger <ArrowUpRight size={13} />
            </Link>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Property-wise income" subtitle={`Expected and collected for ${data.label.en}`} icon={Building2} />
        <div className="h-[230px] px-2 pb-4 pt-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.propertyIncome} margin={{ top: 6, right: 18, left: 4, bottom: 0 }} barGap={4}>
              <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" opacity={0.6} />
              <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} dy={6} />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                width={44}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f1f5f9' }} />
              <Bar dataKey="expected" fill="#c7d2fe" radius={[5, 5, 0, 0]} maxBarSize={34} />
              <Bar dataKey="collected" fill="#6366f1" radius={[5, 5, 0, 0]} maxBarSize={34} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Upcoming due dates" subtitle="Next 10 days" icon={CalendarClock} />
          <div className="px-3 pb-4 pt-2">
            {data.upcomingDue.length === 0 ? (
              <EmptyState compact icon={CalendarClock} title="Nothing due" description="No bills fall due in the next 10 days." />
            ) : (
              <div className="space-y-1">
                {data.upcomingDue.map((item) => (
                  <Link
                    key={item._id}
                    to="/rent"
                    className="flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <Avatar name={item.tenantName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-slate-100">{item.tenantName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatBsShort(item.dueDateBs)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[12px] font-semibold text-slate-800 dark:text-slate-100">{npr(item.outstanding)}</p>
                      <p className={cn('text-[10px] font-semibold', item.daysUntilDue <= 2 ? 'text-amber-600' : 'text-slate-400')}>
                        {relativeBsLabel(item.dueDateBs)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Tenant outstanding"
            subtitle="Largest balances across all months"
            icon={Wallet}
            action={
              <Link to="/reminders" className="text-[11px] font-semibold text-brand-600 hover:underline dark:text-brand-400">
                Remind
              </Link>
            }
          />
          <div className="px-3 pb-4 pt-2">
            {data.debtors.length === 0 ? (
              <EmptyState compact icon={HandCoins} title="All clear!" description="Every tenant is fully paid up." />
            ) : (
              <div className="space-y-1">
                {data.debtors.map((d) => (
                  <div key={d.tenantId} className="flex items-center gap-3 rounded-xl px-2.5 py-2.5">
                    <Avatar name={d.tenantName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-slate-100">{d.tenantName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {d.tenantCode} · {d.bills} bill{d.bills > 1 ? 's' : ''}
                      </p>
                    </div>
                    <span className="rounded-lg bg-rose-50 px-2 py-1 text-[12px] font-bold text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
                      {npr(d.balance)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Upcoming increments"
            subtitle="Next 10% compounding 2-year cycle"
            icon={TrendingUp}
            action={
              <Link to="/rent-history" className="text-[11px] font-semibold text-brand-600 hover:underline dark:text-brand-400">
                History
              </Link>
            }
          />
          <div className="px-3 pb-4 pt-2">
            {data.increments.length === 0 ? (
              <EmptyState compact icon={TrendingUp} title="No increments queued" />
            ) : (
              <div className="space-y-1">
                {data.increments.map((row) => (
                  <div key={row.tenantId} className="flex items-center gap-3 rounded-xl px-2.5 py-2.5">
                    <Avatar name={row.tenantName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-slate-100">{row.tenantName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatBsShort(row.nextEffectiveBs)} · {row.roomNumber}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[12px] font-semibold text-emerald-600 dark:text-emerald-400">{npr(row.nextRent)}</p>
                      <p className="text-[10px] text-slate-400">from {npr(row.currentRent)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Recent payments"
            subtitle="Latest receipts across all months"
            icon={ReceiptText}
            action={
              <Link to="/payments" className="text-[11px] font-semibold text-brand-600 hover:underline dark:text-brand-400">
                All payments
              </Link>
            }
          />
          <div className="overflow-x-auto">
            {data.recentPayments.length === 0 ? (
              <EmptyState compact icon={ReceiptText} title="No payments recorded" />
            ) : (
              <table className="w-full min-w-[520px]">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800">
                    <th className="table-head">Tenant</th>
                    <th className="table-head">Months</th>
                    <th className="table-head">Method</th>
                    <th className="table-head text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentPayments.map((p) => (
                    <tr key={p._id} className="border-b border-slate-50 last:border-0 dark:border-slate-800/60">
                      <td className="table-cell">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={p.tenantName} size="xs" />
                          <div>
                            <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">{p.tenantName}</p>
                            <p className="text-[10px] text-slate-400">{p.paymentCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="table-cell text-[11px]">{p.allocations?.length || 0} month(s)</td>
                      <td className="table-cell">
                        <Badge tone="brand">{METHOD_LABELS[p.method] || p.method}</Badge>
                      </td>
                      <td className="table-cell text-right font-semibold text-emerald-600 dark:text-emerald-400">
                        {npr(p.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Automation log"
            subtitle="Latest system activity"
            icon={CalendarClock}
            action={
              <Link to="/automation" className="text-[11px] font-semibold text-brand-600 hover:underline dark:text-brand-400">
                View all
              </Link>
            }
          />
          <div className="px-5 pb-5 pt-3">
            {data.recentLogs.length === 0 ? (
              <EmptyState compact icon={ReceiptText} title="No activity yet" />
            ) : (
              <ol className="relative space-y-4 border-l border-slate-100 pl-4 dark:border-slate-800">
                {data.recentLogs.map((log) => (
                  <li key={log._id} className="relative">
                    <span
                      className={cn(
                        'absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-slate-900',
                        log.status === 'failed' ? 'bg-rose-500' : 'bg-brand-500'
                      )}
                    />
                    <p className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">{log.operation}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{log.notes}</p>
                    <p className="mt-0.5 text-[10px] font-medium text-slate-400">
                      {log.dateBs} · {log.userName} · {timeAgo(log.createdAt)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
