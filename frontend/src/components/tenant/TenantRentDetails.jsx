import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, Clock, ReceiptText, Send, Wallet } from 'lucide-react';
import Button from '../ui/Button';
import Badge, { StatusBadge } from '../ui/Badge';
import { cn, METHOD_LABELS, npr } from '../../lib/format';
import { currentPeriod, formatBsShort, periodLabel } from '../../lib/bs';

const amountLeft = (row) => Math.max(0, Number(row.totalDue || 0) - Number(row.amountPaid || 0));

export default function TenantRentDetails({ tenant, summary }) {
  const navigate = useNavigate();
  const cp = currentPeriod();

  const fallbackCharges = useMemo(
    () =>
      (tenant?.ledgers || []).map((l) => ({
        period: l.period,
        periodLabelEn: l.periodLabelEn,
        rent: l.rent,
        water: l.water,
        totalDue: l.totalDue,
        amountPaid: l.amountPaid,
        status: l.status,
        dueDateBs: l.dueDateBs,
      })),
    [tenant]
  );

  const charges = useMemo(() => {
    const source = summary?.charges?.length ? summary.charges : fallbackCharges;
    return [...source].sort((a, b) => String(a.period).localeCompare(String(b.period)));
  }, [summary, fallbackCharges]);
  const payments = useMemo(
    () =>
      [...(summary?.payments || [])].sort(
        (a, b) => new Date(b.paidOnAd || 0) - new Date(a.paidOnAd || 0) || String(b.paidOnBs).localeCompare(String(a.paidOnBs))
      ),
    [summary]
  );

  const totalBilled = summary ? Number(summary.totalBilled || 0) : fallbackCharges.reduce((s, c) => s + Number(c.totalDue || 0), 0);
  const totalPaid = summary ? Number(summary.verifiedPaid || 0) : fallbackCharges.reduce((s, c) => s + Number(c.amountPaid || 0), 0);
  const totalPending = Math.max(0, Number(summary?.closingBalance ?? totalBilled - totalPaid));
  const pendingCharges = charges.filter((c) => amountLeft(c) > 0.5);
  const currentCharge = charges.find((c) => c.period === cp);
  const currentRemaining = currentCharge ? amountLeft(currentCharge) : 0;
  const currentStatus =
    !currentCharge || currentRemaining <= 0
      ? 'paid'
      : Number(currentCharge.amountPaid || 0) > 0
        ? 'partial'
        : 'unpaid';

  const cards = [
    {
      label: 'Total billed till now',
      value: npr(totalBilled),
      sub: `${charges.length} billing period${charges.length === 1 ? '' : 's'}`,
      icon: ReceiptText,
      tone: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300',
    },
    {
      label: 'Total paid till now',
      value: npr(totalPaid),
      sub: `${payments.length} verified payment${payments.length === 1 ? '' : 's'}`,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',
    },
    {
      label: 'Total pending due',
      value: npr(totalPending),
      sub: pendingCharges.length ? `${pendingCharges.length} open period${pendingCharges.length === 1 ? '' : 's'}` : 'All clear',
      icon: Clock,
      tone: totalPending > 0 ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/40">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{card.label}</p>
              <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl', card.tone)}>
                <card.icon size={15} />
              </span>
            </div>
            <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{card.value}</p>
            <p className="text-[10px] text-slate-400">{card.sub}</p>
          </div>
        ))}

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/40">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Current month</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300">
              <Wallet size={15} />
            </span>
          </div>
          <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{npr(currentRemaining)}</p>
          <div className="mt-1 flex items-center gap-2">
            <StatusBadge status={currentStatus} />
            {currentCharge ? <span className="text-[10px] text-slate-400">{currentCharge.periodLabelEn}</span> : <span className="text-[10px] text-slate-400">No bill yet</span>}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="xs" icon={Wallet} onClick={() => navigate(`/rent?tenant=${tenant._id}`)}>
          Record payment
        </Button>
        <Button size="xs" variant="secondary" icon={Send} onClick={() => navigate('/reminders')}>
          Send reminder
        </Button>
      </div>

      <div>
        <h4 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-slate-800 dark:text-slate-100">
          <Clock size={14} /> Pending dues
        </h4>
        {pendingCharges.length === 0 ? (
          <div className="rounded-xl border border-emerald-200/70 bg-emerald-50 px-4 py-5 text-center dark:border-emerald-500/20 dark:bg-emerald-500/10">
            <CheckCircle2 size={18} className="mx-auto text-emerald-500" />
            <p className="mt-1.5 text-[12px] font-semibold text-emerald-700 dark:text-emerald-300">No pending dues</p>
            <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80">Every billing period is fully paid.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800">
            <table className="w-full min-w-[640px]">
              <thead className="bg-slate-50 text-left dark:bg-slate-900">
                <tr>
                  <th className="table-head">BS Month</th>
                  <th className="table-head text-right">Base rent</th>
                  <th className="table-head text-right">Adjustments</th>
                  <th className="table-head text-right">Paid</th>
                  <th className="table-head text-right">Remaining</th>
                  <th className="table-head text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {pendingCharges.map((c) => (
                  <tr key={c.period} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="table-cell text-[12px] font-medium">{c.periodLabelEn || periodLabel(c.period).en}</td>
                    <td className="table-cell text-right text-[12px]">{npr(c.rent)}</td>
                    <td className="table-cell text-right text-[12px]">{Number(c.water) > 0 ? npr(c.water) : '—'}</td>
                    <td className="table-cell text-right text-[12px] text-emerald-600 dark:text-emerald-400">{npr(c.amountPaid)}</td>
                    <td className="table-cell text-right text-[12px] font-semibold text-rose-600 dark:text-rose-400">{npr(amountLeft(c))}</td>
                    <td className="table-cell text-right">
                      <StatusBadge status={amountLeft(c) <= 0 ? 'paid' : Number(c.amountPaid) > 0 ? 'partial' : 'unpaid'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div>
        <h4 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-slate-800 dark:text-slate-100">
          <ReceiptText size={14} /> Payment history
        </h4>
        {payments.length === 0 ? (
          <div className="rounded-xl bg-slate-50 px-4 py-5 text-center dark:bg-slate-800/40">
            <p className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">No payments recorded yet</p>
            <p className="text-[11px] text-slate-400">Verified payments will appear here newest first.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {payments.map((p) => (
              <div key={p.id || p.paymentCode} className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[12px] font-semibold text-slate-800 dark:text-slate-100">{npr(p.amount)}</p>
                      <Badge tone="brand">{METHOD_LABELS[p.method] || p.method}</Badge>
                      {p.voided ? <Badge tone="overdue">Voided</Badge> : null}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {formatBsShort(p.paidOnBs)} BS
                      {p.paidOnAd ? ` · ${new Date(p.paidOnAd).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
                    </p>
                  </div>
                  <p className="text-[10px] text-slate-400">{p.paymentCode}</p>
                </div>
                <div className="mt-1.5 grid gap-1 text-[11px] sm:grid-cols-2">
                  <p className="text-slate-500 dark:text-slate-400">
                    <span className="text-slate-400">Period: </span>
                    {(p.allocations || []).map((a) => periodLabel(a.period).en).filter(Boolean).join(', ') || '—'}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    <span className="text-slate-400">Reference: </span>
                    {p.reference || '—'}
                  </p>
                </div>
                {p.notes ? <p className="mt-1 text-[11px] text-slate-400">Note: {p.notes}</p> : null}
                {p.receiptUrl ? (
                  <a href={p.receiptUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-300">
                    View receipt <ArrowUpRight size={11} />
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
