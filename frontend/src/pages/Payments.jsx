import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Download,
  Banknote,
  CheckCircle2,
  Landmark,
  Printer,
  Receipt,
  ReceiptText,
  SearchX,
  ShieldAlert,
  Smartphone,
  Wallet,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import { TableSkeleton } from '../components/ui/Skeleton';
import SearchInput from '../components/ui/SearchInput';
import Badge from '../components/ui/Badge';
import Avatar from '../components/ui/Avatar';
import Segmented from '../components/ui/Segmented';
import { Field, Input, Select } from '../components/ui/Field';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { cn, downloadBlob, METHOD_LABELS, npr } from '../lib/format';
import { formatBsShort, periodLabel } from '../lib/bs';

function monthsSummary(allocations = []) {
  const list = allocations.map((a) => periodLabel(a.period).en).filter(Boolean);
  if (!list.length) return '—';
  if (list.length <= 2) return list.join(', ');
  return `${list[0]} +${list.length - 1} more`;
}

const METHODS = [
  { value: 'cash', label: 'Cash', icon: Banknote },
  { value: 'bank', label: 'Bank', icon: Landmark },
  { value: 'digital', label: 'Digital', icon: Smartphone },
  { value: 'other', label: 'Other', icon: Receipt },
];

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({ total: 0, count: 0, byMethod: {} });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('all');
  const [includeVoided, setIncludeVoided] = useState(false);
  const [org, setOrg] = useState({ orgName: 'GharBhada Rental', orgAddress: '', orgPhone: '' });
  const [receipt, setReceipt] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(null);
  const [voiding, setVoiding] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/payments', { params: { includeVoided: String(includeVoided) } });
      setPayments(data.payments);
      setSummary(data.summary);
    } catch (err) {
      toast.error('Could not load payments', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [includeVoided, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api
      .get('/settings')
      .then(({ data }) => setOrg(data.settings))
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (method !== 'all' && p.method !== method) return false;
      if (!q) return true;
      return (
        p.paymentCode.toLowerCase().includes(q) ||
        p.tenantName.toLowerCase().includes(q) ||
        String(p.reference || '').toLowerCase().includes(q)
      );
    });
  }, [payments, method, search]);

  const confirmVoid = async () => {
    setSaving(true);
    try {
      await api.post(`/payments/${voiding._id}/void`, { reason: voidReason });
      toast.success('Payment voided', 'Affected ledgers were recalculated and the correction logged.');
      setVoiding(null);
      setVoidReason('');
      await load();
    } catch (err) {
      toast.error('Could not void payment', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const header = ['Payment ID', 'Tenant', 'Paid (BS)', 'Amount', 'Method', 'Reference', 'Months', 'Voided'];
    const rows = filtered.map((p) => [
      p.paymentCode,
      p.tenantName,
      p.paidOnBs,
      p.amount,
      p.method,
      p.reference,
      p.allocations.map((a) => a.period).join(' | '),
      p.voided ? 'Yes' : 'No',
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    downloadBlob(csv, 'payments.csv', 'text/csv;charset=utf-8');
    toast.info('Payments exported', `${filtered.length} receipts saved as CSV.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Money in"
        title="Payments"
        subtitle="Immutable receipts with month-wise allocation, void corrections and printable receipts."
        icon={Wallet}
        action={
          <>
            <Button variant="secondary" icon={ReceiptText} onClick={exportCsv} disabled={!filtered.length}>
              Export CSV
            </Button>
            <Button variant="secondary" icon={Wallet} onClick={() => setIncludeVoided((v) => !v)}>
              {includeVoided ? 'Hide voided' : 'Show voided'}
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Total collected', value: npr(summary.total), icon: Wallet, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300' },
          { label: 'Receipts', value: summary.count, icon: ReceiptText, tone: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300', raw: true },
          ...METHODS.slice(0, 2).map((m) => ({
            label: m.label,
            value: npr(summary.byMethod?.[m.value] || 0),
            icon: m.icon,
            tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300',
          })),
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
          value={method}
          onChange={setMethod}
          options={[{ value: 'all', label: 'All methods' }, ...METHODS.map((m) => ({ value: m.value, label: m.label }))]}
        />
        <SearchInput value={search} onChange={setSearch} placeholder="Search receipt, tenant, reference…" />
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={7} cols={6} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={search || method !== 'all' ? SearchX : ReceiptText}
            title="No payments found"
            description="Record payments from the rent ledger — receipts appear here instantly."
            action={
              search || method !== 'all' ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setMethod('all');
                  }}
                >
                  Reset filters
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="bg-slate-50/70 dark:bg-slate-900">
                <tr className="border-b border-slate-100 dark:border-slate-800">
                  <th className="table-head">Receipt</th>
                  <th className="table-head">Tenant</th>
                  <th className="table-head">Months applied</th>
                  <th className="table-head">Method</th>
                  <th className="table-head">Paid (BS)</th>
                  <th className="table-head text-right">Amount</th>
                  <th className="table-head text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p._id} className={cn('border-b border-slate-50 transition last:border-0 hover:bg-slate-50/70 dark:border-slate-800/60 dark:hover:bg-slate-800/30', p.voided && 'opacity-60')}>
                    <td className="table-cell">
                      <div className="flex items-center gap-2">
                        <p className="text-[12px] font-semibold text-slate-800 dark:text-slate-100">{p.paymentCode}</p>
                        {p.voided ? <Badge tone="overdue">Voided</Badge> : null}
                      </div>
                      <p className="text-[10px] text-slate-400">{p.recordedBy || '—'}</p>
                    </td>
                    <td className="table-cell">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={p.tenantName} size="xs" />
                        <div>
                          <p className="text-[12px] font-semibold text-slate-800 dark:text-slate-100">{p.tenantName}</p>
                          <p className="text-[10px] text-slate-400">Room {p.roomNumber}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell">
                      <p className="text-[11px]" title={p.allocations.map((a) => periodLabel(a.period).en).join(', ')}>
                        {monthsSummary(p.allocations)}
                      </p>
                    </td>
                    <td className="table-cell">
                      <Badge tone="brand">{METHOD_LABELS[p.method] || p.method}</Badge>
                    </td>
                    <td className="table-cell text-[11px]">{formatBsShort(p.paidOnBs)}</td>
                    <td className="table-cell text-right font-semibold text-emerald-600 dark:text-emerald-400">{npr(p.amount)}</td>
                    <td className="table-cell">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="xs" icon={Receipt} onClick={() => setReceipt({ ...p, org })}>
                          Receipt
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          icon={Download}
                          disabled={downloadingPdf === p._id}
                          onClick={async () => {
                            setDownloadingPdf(p._id);
                            try {
                              const { data } = await api.get(`/payments/${p._id}/receipt`, { responseType: 'blob' });
                              downloadBlob(data, `receipt-${p.paymentCode}.pdf`, 'application/pdf');
                            } catch (err) {
                              toast.error('Could not download receipt', getErrorMessage(err));
                            } finally {
                              setDownloadingPdf(null);
                            }
                          }}
                        >
                          PDF
                        </Button>
                        {!p.voided ? (
                          <Button
                            variant="ghost"
                            size="xs"
                            icon={Ban}
                            className="text-rose-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                            onClick={() => {
                              setVoiding(p);
                              setVoidReason('');
                            }}
                          >
                            Void
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Payment receipt"
        subtitle={receipt?.paymentCode}
        icon={Receipt}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReceipt(null)}>
              Close
            </Button>
            <Button icon={Printer} onClick={() => window.print()}>
              Print / save PDF
            </Button>
          </>
        }
      >
        {receipt ? (
          <div
            id="print-receipt"
            className="mx-auto max-w-[360px] rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <div className="text-center">
              <p className="text-base font-bold">{receipt.org?.orgName || 'GharBhada Rental'}</p>
              <p className="text-[11px] text-slate-500">{receipt.org?.orgAddress}</p>
              {receipt.org?.orgPhone ? <p className="text-[11px] text-slate-500">☎ {receipt.org.orgPhone}</p> : null}
            </div>
            <div className="my-3 border-t border-dashed border-slate-300 dark:border-slate-700" />
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-500">Receipt no.</span>
              <span className="font-semibold">{receipt.paymentCode}</span>
            </div>
            <div className="mt-1 flex justify-between text-[11px]">
              <span className="text-slate-500">Date (BS)</span>
              <span className="font-semibold">{formatBsShort(receipt.paidOnBs)}</span>
            </div>
            <div className="my-3 border-t border-dashed border-slate-300 dark:border-slate-700" />
            <div className="space-y-1.5 text-[12px]">
              <Row label="Tenant" value={receipt.tenantName} />
              <Row label="Property" value={receipt.propertyName} />
              <Row label="Room" value={receipt.roomNumber} />
              <Row label="Months" value={receipt.allocations.map((a) => periodLabel(a.period).en).join(', ')} />
              <Row label="Method" value={METHOD_LABELS[receipt.method] || receipt.method} />
              {receipt.reference ? <Row label="Reference" value={receipt.reference} /> : null}
            </div>
            <div className="my-3 border-t border-dashed border-slate-300 dark:border-slate-700" />
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">Amount paid</span>
              <span className="text-xl font-bold">{npr(receipt.amount)}</span>
            </div>
            {receipt.voided ? (
              <p className="mt-3 rounded-lg bg-rose-50 px-2 py-1.5 text-center text-[10px] font-bold uppercase tracking-wide text-rose-600">
                Voided — {receipt.voidReason}
              </p>
            ) : null}
            <div className="my-3 border-t border-dashed border-slate-300 dark:border-slate-700" />
            <p className="text-center text-[10px] leading-relaxed text-slate-400">
              Collected by {receipt.recordedBy || '—'} · Thank you.
              <br />
              Computer generated receipt — no signature required.
            </p>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(voiding)}
        onClose={() => setVoiding(null)}
        title={`Void ${voiding?.paymentCode || 'payment'}?`}
        subtitle="The receipt is kept for audit. Balances on every affected month are recalculated."
        icon={ShieldAlert}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setVoiding(null)} disabled={saving}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmVoid} loading={saving} disabled={voidReason.trim().length < 3}>
              Void payment
            </Button>
          </>
        }
      >
        {voiding ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-3 text-[12px] dark:bg-slate-800/50">
              <div className="flex justify-between">
                <span className="text-slate-500">Tenant</span>
                <span className="font-semibold">{voiding.tenantName}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-slate-500">Amount</span>
                <span className="font-semibold">{npr(voiding.amount)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-slate-500">Months</span>
                <span className="font-medium">{voiding.allocations.map((a) => a.period).join(', ')}</span>
              </div>
            </div>
            <Field label="Correction reason" required hint="Logged in the automation log with your name.">
              <Input
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="e.g. duplicate entry / wrong amount"
              />
            </Field>
            <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
              <ShieldAlert size={13} className="mt-0.5 shrink-0" />
              Nothing is deleted. The payment stays visible as voided and can be re-entered correctly.
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span className="text-right font-medium">{value || '—'}</span>
    </div>
  );
}
