import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Banknote,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Droplets,
  HandCoins,
  Landmark,
  Printer,
  Receipt,
  ReceiptText,
  SearchX,
  Smartphone,
  TriangleAlert,
  Wallet,
  Wand2,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import { TableSkeleton } from '../components/ui/Skeleton';
import SearchInput from '../components/ui/SearchInput';
import Badge, { StatusBadge } from '../components/ui/Badge';
import Segmented from '../components/ui/Segmented';
import Avatar from '../components/ui/Avatar';
import BsDatePicker from '../components/BsDatePicker';
import { Field, Input, Select, Textarea } from '../components/ui/Field';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { cn, downloadBlob, METHOD_LABELS, npr } from '../lib/format';
import { currentPeriod, formatBsShort, lastCompletedPeriod, periodLabel, shiftPeriod, todayBs } from '../lib/bs';

const METHODS = [
  { value: 'cash', label: 'Cash', icon: Banknote },
  { value: 'bank', label: 'Bank', icon: Landmark },
  { value: 'digital', label: 'Digital', icon: Smartphone },
  { value: 'other', label: 'Other', icon: Receipt },
];

export default function RentLedger() {
  const [params] = useSearchParams();
  // Bills are issued only for months that fully ended, so open on the latest billable month.
  const [period, setPeriod] = useState(lastCompletedPeriod());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState(params.get('status') || 'all');
  const [search, setSearch] = useState('');
  const [generateOpen, setGenerateOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [payingLedger, setPayingLedger] = useState(null);
  const [org, setOrg] = useState({ orgName: 'GharBhada Rental', orgAddress: '', orgPhone: '' });
  const [payment, setPayment] = useState({ amount: '', method: 'cash', paidOnBs: todayBs(), reference: '', notes: '', mode: 'specific' });
  const [allocationPreview, setAllocationPreview] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const toast = useToast();

  const load = useCallback(
    async (targetPeriod = period) => {
      setLoading(true);
      try {
        const { data: res } = await api.get('/ledger', { params: { period: targetPeriod } });
        setData(res);
      } catch (err) {
        toast.error('Could not load the rent ledger', getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [period, toast]
  );

  useEffect(() => {
    load(period);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  useEffect(() => {
    api
      .get('/settings')
      .then(({ data: res }) => setOrg(res.settings))
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    if (!data?.ledgers) return [];
    const q = search.trim().toLowerCase();
    return data.ledgers.filter((l) => {
      if (status !== 'all' && l.status !== status) return false;
      if (!q) return true;
      return (
        l.tenantName.toLowerCase().includes(q) ||
        l.tenantCode.toLowerCase().includes(q) ||
        String(l.roomNumber || '').toLowerCase().includes(q) ||
        l.ledgerCode.toLowerCase().includes(q)
      );
    });
  }, [data, status, search]);

  const openGenerate = async () => {
    if (period >= currentPeriod()) {
      toast.error('Month still running', 'You can bill this month only after it fully ends.');
      return;
    }
    setGenerateOpen(true);
    setPreviewLoading(true);
    setPreview(null);
    try {
      const { data: res } = await api.get('/ledger/preview', { params: { period } });
      setPreview(res);
    } catch (err) {
      toast.error('Could not build the generation preview', getErrorMessage(err));
    } finally {
      setPreviewLoading(false);
    }
  };

  const confirmGenerate = async () => {
    setGenerating(true);
    try {
      const { data: res } = await api.post('/ledger/generate', { period });
      toast.success(
        'Monthly bills generated',
        res.generated > 0
          ? `${res.generated} bill${res.generated > 1 ? 's' : ''} created for ${periodLabel(period).en}.`
          : 'All active tenants already have a bill for this month.'
      );
      setGenerateOpen(false);
      await load(period);
    } catch (err) {
      toast.error('Generation failed', getErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const openPayment = (ledger) => {
    setPayingLedger(ledger);
    setPayment({
      amount: String(ledger.outstanding),
      method: 'cash',
      paidOnBs: todayBs(),
      reference: '',
      notes: '',
      mode: 'specific',
    });
    setIdempotencyKey(crypto.randomUUID());
    setAllocationPreview(null);
  };

  useEffect(() => {
    if (!payingLedger) return undefined;
    const value = Number(payment.amount);
    if (!value || value <= 0) {
      setAllocationPreview(null);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { data: res } = await api.get('/payments/preview', {
          params: {
            tenantId: payingLedger.tenant,
            amount: value,
            mode: payment.mode,
            ledgerId: payingLedger._id,
          },
        });
        if (!cancelled) setAllocationPreview(res);
      } catch {
        if (!cancelled) setAllocationPreview(null);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [payment.amount, payment.mode, payingLedger]);

  const submitPayment = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data: res } = await api.post('/payments', {
        tenantId: payingLedger.tenant,
        ledgerId: payingLedger._id,
        amount: Number(payment.amount),
        mode: payment.mode,
        method: payment.method,
        paidOnBs: payment.paidOnBs,
        reference: payment.reference,
        notes: payment.notes,
        idempotencyKey,
      });
      toast.success('Payment recorded', `${npr(res.payment.amount)} received from ${res.payment.tenantName}.`);
      setReceipt({ ...res.payment, org });
      setPayingLedger(null);
      await load(period);
    } catch (err) {
      toast.error('Could not record the payment', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const header = ['Ledger ID', 'Tenant ID', 'Tenant', 'Property', 'Room', 'Month', 'Rent', 'Water', 'Total', 'Paid', 'Outstanding', 'Due (BS)', 'Status'];
    const rows = filtered.map((l) => [
      l.ledgerCode,
      l.tenantCode,
      l.tenantName,
      l.propertyName,
      l.roomNumber,
      l.period,
      l.rent,
      l.water,
      l.totalDue,
      l.amountPaid,
      l.outstanding,
      l.dueDateBs,
      l.status,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    downloadBlob(csv, `rent-ledger-${period}.csv`, 'text/csv;charset=utf-8');
    toast.info('Ledger exported', `${filtered.length} rows saved as CSV.`);
  };

  const label = periodLabel(period);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Bikram Sambat billing"
        title="Rent ledger"
        subtitle="Every BS month bill with rent, water, payments and outstanding balance."
        icon={ReceiptText}
        action={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!filtered.length}>
              Export
            </Button>
            <Button
              icon={Wand2}
              onClick={openGenerate}
              disabled={period >= currentPeriod()}
              title={period >= currentPeriod() ? 'The running BS month cannot be billed yet' : undefined}
            >
              Generate monthly rent
            </Button>
          </>
        }
      />

      <Card className="flex flex-col items-stretch gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPeriod(shiftPeriod(period, -1))}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:hover:border-brand-600"
            aria-label="Previous BS month"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="min-w-[190px] text-center">
            <p className="text-lg font-bold leading-tight text-slate-900 dark:text-white">{label.en}</p>
            <p className="font-np text-[11px] text-slate-400">{label.np}</p>
          </div>
          <button
            type="button"
            onClick={() => setPeriod(shiftPeriod(period, 1))}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:hover:border-brand-600"
            aria-label="Next BS month"
          >
            <ChevronRight size={18} />
          </button>
          {period === currentPeriod() ? (
            <Badge tone="unpaid" dot>
              Running month · not billable
            </Badge>
          ) : period === lastCompletedPeriod() ? (
            <Badge tone="brand" dot>
              Latest billable month
            </Badge>
          ) : (
            <Button variant="ghost" size="sm" icon={CalendarDays} onClick={() => setPeriod(lastCompletedPeriod())}>
              Latest month
            </Button>
          )}
        </div>
        <SearchInput value={search} onChange={setSearch} placeholder="Search tenant, room, ledger…" />
      </Card>

      {data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {[
            { label: 'Expected rent', value: data.totals.rent, icon: ReceiptText, tone: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300' },
            { label: 'Expected water', value: data.totals.water, icon: Droplets, tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300' },
            { label: 'Collected', value: data.totals.collected, icon: HandCoins, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300' },
            { label: 'Outstanding', value: data.totals.outstanding, icon: Wallet, tone: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300' },
            { label: 'Bills issued', value: data.total, icon: Receipt, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300', raw: true },
          ].map((s) => (
            <Card key={s.label} className="flex items-center gap-3 p-4">
              <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', s.tone)}>
                <s.icon size={18} />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{s.label}</p>
                <p className="text-[15px] font-bold text-slate-900 dark:text-white">
                  {s.raw ? s.value : npr(s.value)}
                </p>
              </div>
            </Card>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'All', count: data?.total || 0 },
            { value: 'unpaid', label: 'Unpaid', count: data?.counts?.unpaid || 0 },
            { value: 'partial', label: 'Partial', count: data?.counts?.partial || 0 },
            { value: 'overdue', label: 'Overdue', count: data?.counts?.overdue || 0 },
            { value: 'paid', label: 'Paid', count: data?.counts?.paid || 0 },
          ]}
        />
        <p className="text-[11px] font-medium text-slate-400">
          {data?.counts?.paid || 0} of {data?.total || 0} settled this month
        </p>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={7} cols={6} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={search || status !== 'all' ? SearchX : ReceiptText}
            title={data?.total === 0 ? `No bills for ${label.en}` : 'No bills match this filter'}
            description={
              data?.total === 0
                ? 'Generate this month’s bills for every active tenant in one click.'
                : 'Try another status or search term.'
            }
            action={
              data?.total === 0 ? (
                period >= currentPeriod() ? (
                  <Badge tone="unpaid" dot>
                    This month is still running — billing opens next month
                  </Badge>
                ) : (
                  <Button icon={Wand2} onClick={openGenerate}>
                    Generate monthly rent
                  </Button>
                )
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setStatus('all');
                    setSearch('');
                  }}
                >
                  Reset filters
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1140px]">
              <thead className="bg-slate-50/70 dark:bg-slate-900">
                <tr className="border-b border-slate-100 dark:border-slate-800">
                  <th className="table-head">Tenant</th>
                  <th className="table-head">Unit</th>
                  <th className="table-head text-right">Rent</th>
                  <th className="table-head text-right">Water</th>
                  <th className="table-head text-right">Total</th>
                  <th className="table-head text-right">Paid</th>
                  <th className="table-head text-right">Outstanding</th>
                  <th className="table-head">Due (BS)</th>
                  <th className="table-head">Status</th>
                  <th className="table-head text-right">Collect</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((l) => (
                  <tr
                    key={l._id}
                    className="border-b border-slate-50 transition last:border-0 hover:bg-slate-50/70 dark:border-slate-800/60 dark:hover:bg-slate-800/30"
                  >
                    <td className="table-cell">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={l.tenantName} size="xs" />
                        <div>
                          <p className="whitespace-nowrap text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                            {l.tenantName}
                          </p>
                          <p className="whitespace-nowrap text-[10px] text-slate-400">{l.ledgerCode}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell">
                      <p className="flex items-center gap-1 text-[12px] font-medium text-slate-700 dark:text-slate-200">
                        <Building2 size={11} className="text-slate-400" /> {l.propertyName || '—'}
                      </p>
                      <p className="text-[11px] text-slate-400">Room {l.roomNumber || '—'}</p>
                    </td>
                    <td className="table-cell text-right">{npr(l.rent)}</td>
                    <td className="table-cell text-right">
                      <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                        <Droplets size={11} /> {npr(l.water)}
                      </span>
                    </td>
                    <td className="table-cell text-right font-medium">{npr(l.totalDue)}</td>
                    <td className="table-cell text-right text-emerald-600 dark:text-emerald-400">{npr(l.amountPaid)}</td>
                    <td className="table-cell text-right">
                      <span className={cn('font-semibold', l.outstanding > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400')}>
                        {npr(l.outstanding)}
                      </span>
                    </td>
                    <td className="table-cell whitespace-nowrap">
                      <p className="text-[11px]">{formatBsShort(l.dueDateBs)}</p>
                      {l.dueDayAdjusted ? (
                        <span className="text-[10px] font-medium text-amber-600" title="Due day clamped to the last valid day of this BS month">
                          day adjusted
                        </span>
                      ) : null}
                      {l.daysOverdue > 0 ? (
                        <p className="text-[10px] font-semibold text-rose-500">{l.daysOverdue}d overdue</p>
                      ) : null}
                    </td>
                    <td className="table-cell">
                      <StatusBadge status={l.status} />
                    </td>
                    <td className="table-cell text-right">
                      {l.status === 'paid' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 size={13} /> Settled
                        </span>
                      ) : (
                        <Button size="xs" variant="soft" icon={HandCoins} onClick={() => openPayment(l)}>
                          Collect
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Generation preview */}
      <Modal
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        title={`Generate rent for ${label.en}`}
        subtitle="Preview every active tenant before writing bills. Duplicate months are skipped automatically."
        icon={Wand2}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setGenerateOpen(false)} disabled={generating}>
              Cancel
            </Button>
            <Button
              onClick={confirmGenerate}
              loading={generating}
              disabled={!preview?.count}
              icon={Wand2}
            >
              Confirm & generate {preview?.count ? `(${preview.count})` : ''}
            </Button>
          </>
        }
      >
        {previewLoading ? (
          <TableSkeleton rows={5} cols={4} />
        ) : !preview ? null : preview.count === 0 ? (
          <EmptyState
            compact
            icon={CheckCircle2}
            title="Nothing to generate"
            description="Every active tenant already has a bill for this month, or no tenant is billable yet."
          />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Tenants', value: preview.count, raw: true },
                { label: 'Rent', value: npr(preview.totals.rent) },
                { label: 'Water', value: npr(preview.totals.water) },
              ].map((s) => (
                <div key={s.label} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{s.label}</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">{s.value}</p>
                </div>
              ))}
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full">
                <thead className="bg-slate-50 dark:bg-slate-900">
                  <tr>
                    <th className="table-head">Tenant</th>
                    <th className="table-head">Unit</th>
                    <th className="table-head text-right">Rent</th>
                    <th className="table-head text-right">Water</th>
                    <th className="table-head text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((row) => (
                    <tr key={row.tenantId} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="table-cell">
                        <p className="text-[12px] font-medium">{row.tenantName}</p>
                        <p className="text-[10px] text-slate-400">
                          {row.tenantCode}
                          {row.incrementsApplied > 0 ? ` · ${row.incrementsApplied} increment(s)` : ''}
                        </p>
                      </td>
                      <td className="table-cell text-[11px]">
                        {row.propertyName}
                        <span className="block text-slate-400">Room {row.roomNumber}</span>
                      </td>
                      <td className="table-cell text-right text-[12px]">{npr(row.rent)}</td>
                      <td className="table-cell text-right text-[12px]">{npr(row.water)}</td>
                      <td className="table-cell text-right text-[12px] font-semibold">{npr(row.totalDue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
              <TriangleAlert size={13} className="mt-0.5 shrink-0" />
              Bills are permanent financial records. Confirm only after checking tenants, rent and water amounts.
            </p>
          </div>
        )}
      </Modal>

      {/* Collect payment */}
      <Modal
        open={Boolean(payingLedger)}
        onClose={() => setPayingLedger(null)}
        title="Record payment"
        subtitle={payingLedger ? `${payingLedger.tenantName} · ${payingLedger.periodLabelEn}` : ''}
        icon={HandCoins}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayingLedger(null)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="payment-form" icon={CheckCircle2} loading={saving}>
              Save payment
            </Button>
          </>
        }
      >
        {payingLedger ? (
          <form id="payment-form" onSubmit={submitPayment} className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-violet-700 p-4 text-white">
              <div className="flex items-center justify-between text-[11px] text-white/70">
                <span>Outstanding balance</span>
                <span>Due {formatBsShort(payingLedger.dueDateBs)} BS</span>
              </div>
              <p className="mt-1 text-2xl font-bold">{npr(payingLedger.outstanding)}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/15 pt-3 text-[11px]">
                <div>
                  <p className="text-white/60">Rent</p>
                  <p className="font-semibold">{npr(payingLedger.rent)}</p>
                </div>
                <div>
                  <p className="text-white/60">Water</p>
                  <p className="font-semibold">{npr(payingLedger.water)}</p>
                </div>
                <div>
                  <p className="text-white/60">Already paid</p>
                  <p className="font-semibold">{npr(payingLedger.amountPaid)}</p>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Amount received (NPR)" required htmlFor="pay-amount">
                <Input
                  id="pay-amount"
                  type="number"
                  min="1"
                  value={payment.amount}
                  onChange={(e) => setPayment((p) => ({ ...p, amount: e.target.value }))}
                  required
                />
              </Field>
              <Field label="Paid on (BS)" required>
                <BsDatePicker value={payment.paidOnBs} onChange={(v) => setPayment((p) => ({ ...p, paidOnBs: v }))} />
              </Field>
              <Field label="Allocation" htmlFor="pay-mode" className="sm:col-span-2">
                <Select
                  id="pay-mode"
                  value={payment.mode}
                  onChange={(e) => setPayment((p) => ({ ...p, mode: e.target.value }))}
                >
                  <option value="specific">This month only ({payingLedger.periodLabelEn})</option>
                  <option value="auto">Auto-allocate — oldest outstanding first</option>
                </Select>
              </Field>
            </div>

            <Field label="Payment method">
              <div className="grid grid-cols-4 gap-2">
                {METHODS.map((m) => {
                  const active = payment.method === m.value;
                  return (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setPayment((p) => ({ ...p, method: m.value }))}
                      className={cn(
                        'flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-semibold transition',
                        active
                          ? 'border-brand-400 bg-brand-50 text-brand-700 ring-2 ring-brand-500/20 dark:border-brand-500/50 dark:bg-brand-500/10 dark:text-brand-300'
                          : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                      )}
                    >
                      <m.icon size={16} />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Reference / transaction ID" htmlFor="pay-ref">
                <Input
                  id="pay-ref"
                  value={payment.reference}
                  onChange={(e) => setPayment((p) => ({ ...p, reference: e.target.value }))}
                  placeholder="Optional for cash"
                />
              </Field>
              <Field label="Notes" htmlFor="pay-notes">
                <Input
                  id="pay-notes"
                  value={payment.notes}
                  onChange={(e) => setPayment((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Optional remark"
                />
              </Field>
            </div>

            {allocationPreview ? (
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Wallet size={12} /> Allocation preview
                </p>
                <div className="space-y-1">
                  {allocationPreview.allocations.map((a) => (
                    <div key={a.period} className="flex items-center justify-between text-[12px]">
                      <span className="text-slate-600 dark:text-slate-300">{a.label}</span>
                      <span className="font-semibold text-slate-900 dark:text-white">{npr(a.amount)}</span>
                    </div>
                  ))}
                  {allocationPreview.unallocated > 0 ? (
                    <p className="text-[11px] font-semibold text-rose-500">
                      {npr(allocationPreview.unallocated)} would not be allocated — reduce the amount.
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </form>
        ) : null}
      </Modal>

      {/* Receipt */}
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
              <Row
                label="Months"
                value={receipt.allocations?.map((a) => periodLabel(a.period).en).join(', ')}
              />
              <Row label="Method" value={METHOD_LABELS[receipt.method] || receipt.method} />
              {receipt.reference ? <Row label="Reference" value={receipt.reference} /> : null}
            </div>
            <div className="my-3 border-t border-dashed border-slate-300 dark:border-slate-700" />
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">Amount paid</span>
              <span className="text-xl font-bold">{npr(receipt.amount)}</span>
            </div>
            <div className="my-3 border-t border-dashed border-slate-300 dark:border-slate-700" />
            <p className="text-center text-[10px] leading-relaxed text-slate-400">
              Collected by {receipt.recordedBy || '—'} · Thank you.
              <br />
              Computer generated receipt — no signature required.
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
