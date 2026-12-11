import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, RefreshCw, SearchX, TrendingUp, Users } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card, { CardHeader } from '../components/ui/Card';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import { TableSkeleton } from '../components/ui/Skeleton';
import SearchInput from '../components/ui/SearchInput';
import Badge from '../components/ui/Badge';
import Avatar from '../components/ui/Avatar';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { npr } from '../lib/format';
import { formatBsShort } from '../lib/bs';

export default function RentHistory() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get('/rent-history');
      setData(res);
    } catch (err) {
      toast.error('Could not load rent history', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!data?.history) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.history;
    return data.history.filter(
      (h) => h.tenantName.toLowerCase().includes(q) || h.tenantCode.toLowerCase().includes(q)
    );
  }, [data, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${data?.settings?.percent ?? 10}% every ${data?.settings?.cycleMonths ?? 24} months`}
        title="Rent history"
        subtitle="Every compounding increment with its effective Bikram Sambat date, plus the cycles still to come."
        icon={TrendingUp}
        action={
          <>
            <SearchInput value={search} onChange={setSearch} placeholder="Search tenant…" />
            <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>
              Refresh
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Bills adjusted by increments', value: data?.count ?? 0, icon: TrendingUp },
          { label: 'Tenants with a next cycle', value: data?.upcoming?.length ?? 0, icon: Users },
          { label: 'Increment policy', value: `${data?.settings?.percent ?? 10}% / ${data?.settings?.cycleMonths ?? 24} mo`, icon: CalendarClock },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-3 p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
              <s.icon size={18} />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{s.label}</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white">{s.value}</p>
            </div>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Recorded increments"
          subtitle="Historical rents are immutable — a new row is added for each cycle"
          icon={TrendingUp}
        />
        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={search ? SearchX : TrendingUp}
            title={search ? 'No matching increment records' : 'No increments applied yet'}
            description="A tenant’s first 10% increment is recorded after 24 completed months."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px]">
              <thead className="bg-slate-50/70 dark:bg-slate-900">
                <tr className="border-b border-slate-100 dark:border-slate-800">
                  <th className="table-head">Tenant</th>
                  <th className="table-head">Increment</th>
                  <th className="table-head">Effective (BS)</th>
                  <th className="table-head text-right">Previous rent</th>
                  <th className="table-head text-right">Increase</th>
                  <th className="table-head text-right">New rent</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((h) => (
                  <tr key={h._id} className="border-b border-slate-50 last:border-0 dark:border-slate-800/60">
                    <td className="table-cell">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={h.tenantName} size="xs" />
                        <div>
                          <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">{h.tenantName}</p>
                          <p className="text-[10px] text-slate-400">{h.tenantCode}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell text-[12px]">#{h.incrementNumber}</td>
                    <td className="table-cell text-[12px]">{formatBsShort(h.effectiveBs)}</td>
                    <td className="table-cell text-right text-[12px]">{npr(h.previousRent)}</td>
                    <td className="table-cell text-right">
                      <Badge tone="violet">+{h.increasePercent}%</Badge>
                    </td>
                    <td className="table-cell text-right text-[12px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {npr(h.newRent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title="Upcoming increments" subtitle="Active tenants and their next 2-year cycle" icon={CalendarClock} />
        {loading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : !data?.upcoming?.length ? (
          <EmptyState icon={CalendarClock} title="No upcoming increments" description="Every active tenant is on their first rent cycle." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="bg-slate-50/70 dark:bg-slate-900">
                <tr className="border-b border-slate-100 dark:border-slate-800">
                  <th className="table-head">Tenant</th>
                  <th className="table-head">Unit</th>
                  <th className="table-head">Effective (BS)</th>
                  <th className="table-head text-right">Current rent</th>
                  <th className="table-head text-right">Next rent</th>
                  <th className="table-head text-right">Completed</th>
                </tr>
              </thead>
              <tbody>
                {data.upcoming.map((u) => (
                  <tr key={u.tenantId} className="border-b border-slate-50 last:border-0 dark:border-slate-800/60">
                    <td className="table-cell">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={u.tenantName} size="xs" />
                        <div>
                          <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">{u.tenantName}</p>
                          <p className="text-[10px] text-slate-400">{u.tenantCode}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell text-[11px]">
                      {u.propertyName}
                      <span className="block text-slate-400">Room {u.roomNumber}</span>
                    </td>
                    <td className="table-cell text-[12px]">{formatBsShort(u.effectiveBs)}</td>
                    <td className="table-cell text-right text-[12px]">{npr(u.monthlyRent)}</td>
                    <td className="table-cell text-right text-[12px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {npr(u.nextRent)}
                    </td>
                    <td className="table-cell text-right text-[12px]">{u.completed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
