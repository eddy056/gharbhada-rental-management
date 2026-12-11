import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  SearchX,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import { TableSkeleton } from '../components/ui/Skeleton';
import SearchInput from '../components/ui/SearchInput';
import Badge from '../components/ui/Badge';
import Segmented from '../components/ui/Segmented';
import { Select } from '../components/ui/Field';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { npr } from '../lib/format';
import { formatBsShort } from '../lib/bs';

export default function AutomationLog() {
  const [data, setData] = useState({ logs: [], total: 0, page: 1, pages: 1, operations: [] });
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('all');
  const [operation, setOperation] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get('/automation-logs', {
        params: { page, status, operation, search: search || undefined, limit: 25 },
      });
      setData(res);
    } catch (err) {
      toast.error('Could not load the automation log', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, status, operation, search, toast]);

  useEffect(() => {
    const timer = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audit trail"
        title="Automation log"
        subtitle="Every registration, rent generation, payment, correction and backup — immutable and timestamped in BS."
        icon={History}
        action={<SearchInput value={search} onChange={(v) => { setPage(1); setSearch(v); }} placeholder="Search notes, log ID…" />}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented
          value={status}
          onChange={(v) => {
            setPage(1);
            setStatus(v);
          }}
          options={[
            { value: 'all', label: 'All' },
            { value: 'success', label: 'Success' },
            { value: 'failed', label: 'Failed' },
          ]}
        />
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-slate-400">Operation</span>
          <Select
            value={operation}
            onChange={(e) => {
              setPage(1);
              setOperation(e.target.value);
            }}
            className="h-9 min-w-[200px] py-0 text-[13px]"
          >
            <option value="all">All operations</option>
            {data.operations.map((op) => (
              <option key={op} value={op}>
                {op}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={8} cols={6} />
        ) : data.logs.length === 0 ? (
          <EmptyState
            icon={search || operation !== 'all' || status !== 'all' ? SearchX : History}
            title="No log entries"
            description="Automated operations will be recorded here as you use the system."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="bg-slate-50/70 dark:bg-slate-900">
                <tr className="border-b border-slate-100 dark:border-slate-800">
                  <th className="table-head">Log ID</th>
                  <th className="table-head">Operation</th>
                  <th className="table-head">Status</th>
                  <th className="table-head">Records</th>
                  <th className="table-head">Notes</th>
                  <th className="table-head">Date (BS)</th>
                  <th className="table-head">By</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.map((log) => (
                  <tr
                    key={log._id}
                    onClick={() => setSelected(log)}
                    className="cursor-pointer border-b border-slate-50 transition last:border-0 hover:bg-slate-50/70 dark:border-slate-800/60 dark:hover:bg-slate-800/30"
                  >
                    <td className="table-cell font-mono text-[11px] text-slate-500">{log.logId}</td>
                    <td className="table-cell">
                      <p className="text-[12px] font-semibold text-slate-800 dark:text-slate-100">{log.operation}</p>
                      {log.amount ? <p className="text-[10px] text-slate-400">{npr(log.amount)}</p> : null}
                    </td>
                    <td className="table-cell">
                      <Badge tone={log.status === 'failed' ? 'overdue' : 'paid'} dot>
                        {log.status === 'failed' ? 'Failed' : 'Success'}
                      </Badge>
                    </td>
                    <td className="table-cell text-[11px]">
                      {log.recordsProcessed} processed
                      <span className="block text-slate-400">{log.recordsGenerated} generated</span>
                    </td>
                    <td className="table-cell max-w-[320px]">
                      <p className="truncate text-[11px] text-slate-600 dark:text-slate-300">{log.notes || '—'}</p>
                    </td>
                    <td className="table-cell text-[11px]">{formatBsShort(log.dateBs)}</td>
                    <td className="table-cell text-[11px] text-slate-500">{log.userName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 dark:border-slate-800">
          <p className="text-[11px] text-slate-400">
            {data.total} entr{data.total === 1 ? 'y' : 'ies'} · page {data.page} of {data.pages}
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="secondary"
              size="xs"
              icon={ChevronLeft}
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Prev
            </Button>
            <Button
              variant="secondary"
              size="xs"
              iconRight={ChevronRight}
              disabled={page >= data.pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.operation}
        subtitle={selected?.logId}
        icon={selected?.status === 'failed' ? AlertCircle : CheckCircle2}
        size="md"
      >
        {selected ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Status', value: selected.status },
                { label: 'Date (BS)', value: formatBsShort(selected.dateBs) },
                { label: 'Processed', value: selected.recordsProcessed },
                { label: 'Generated', value: selected.recordsGenerated },
                { label: 'Amount', value: selected.amount ? npr(selected.amount) : '—' },
                { label: 'By', value: selected.userName },
              ].map((row) => (
                <div key={row.label} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{row.label}</p>
                  <p className="mt-0.5 text-[12px] font-semibold capitalize text-slate-800 dark:text-slate-100">{row.value}</p>
                </div>
              ))}
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Notes</p>
              <p className="mt-1 whitespace-pre-wrap rounded-xl border border-slate-200 p-3 text-[12px] leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                {selected.notes || 'No notes recorded.'}
              </p>
            </div>
            {selected.errorDetails ? (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-500">Error details</p>
                <p className="mt-1 whitespace-pre-wrap rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] leading-relaxed text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                  {selected.errorDetails}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
