import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  HandCoins,
  Landmark,
  Pencil,
  Percent,
  Plus,
  Receipt,
  Smartphone,
  Trash2,
  UserRound,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import Badge from '../components/ui/Badge';
import Avatar from '../components/ui/Avatar';
import BsDatePicker from '../components/BsDatePicker';
import { Field, Input, Select, Textarea } from '../components/ui/Field';
import { PageSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { cn, npr } from '../lib/format';
import { formatBsShort, todayBs } from '../lib/bs';
import { useAuth } from '../context/AuthContext';

const METHODS = [
  { value: 'cash', label: 'Cash', icon: Banknote },
  { value: 'esewa', label: 'eSewa', icon: Smartphone },
  { value: 'khalti', label: 'Khalti', icon: Smartphone },
  { value: 'bank', label: 'Bank Transfer', icon: Landmark },
  { value: 'other', label: 'Other', icon: Receipt },
];

const METHOD_LABELS = Object.fromEntries(METHODS.map((m) => [m.value, m.label]));

const EMPTY_PARTNER = { name: '', phone: '', email: '', sharePercentage: 0, notes: '', isActive: true };
const EMPTY_PAYOUT = {
  partnerId: '',
  amount: '',
  paymentDateBs: todayBs(),
  paymentMethod: 'cash',
  referenceNote: '',
  forMonthYear: '',
};

export default function Partners() {
  const { user } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [partners, setPartners] = useState([]);
  const [summary, setSummary] = useState({ totalPaid: 0 });
  const [payouts, setPayouts] = useState([]);

  const [profileOpen, setProfileOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState(null);
  const [partnerForm, setPartnerForm] = useState(EMPTY_PARTNER);
  const [savingPartner, setSavingPartner] = useState(false);
  const [deletingPartner, setDeletingPartner] = useState(null);
  const [removingPartner, setRemovingPartner] = useState(false);

  const [payoutOpen, setPayoutOpen] = useState(false);
  const [editingPayout, setEditingPayout] = useState(null);
  const [payoutForm, setPayoutForm] = useState(EMPTY_PAYOUT);
  const [savingPayout, setSavingPayout] = useState(false);
  const [deletingPayout, setDeletingPayout] = useState(null);
  const [removingPayout, setRemovingPayout] = useState(false);

  const [filterPartner, setFilterPartner] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');

  const isAdmin = user?.role === 'admin';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [partnerRes, payoutRes] = await Promise.all([api.get('/partners'), api.get('/partner-payouts')]);
      setPartners(partnerRes.data.partners || []);
      setSummary(partnerRes.data.summary || { totalPaid: 0 });
      setPayouts(payoutRes.data.payouts || []);
    } catch (err) {
      toast.error('Could not load partners', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredPayouts = useMemo(() => {
    return payouts.filter((p) => {
      if (filterPartner && String(p.partner?._id || p.partner) !== filterPartner) return false;
      if (filterFrom && p.paymentDateBs < filterFrom) return false;
      if (filterTo && p.paymentDateBs > filterTo) return false;
      return true;
    });
  }, [payouts, filterPartner, filterFrom, filterTo]);

  const filteredTotal = filteredPayouts.reduce((sum, p) => sum + Number(p.amount), 0);

  const openCreatePartner = () => {
    setEditingPartner(null);
    setPartnerForm(EMPTY_PARTNER);
    setProfileOpen(true);
  };

  const openEditPartner = (partner) => {
    setEditingPartner(partner);
    setPartnerForm({
      name: partner.name || '',
      phone: partner.phone || '',
      email: partner.email || '',
      sharePercentage: partner.sharePercentage ?? 0,
      notes: partner.notes || '',
      isActive: partner.isActive !== false,
    });
    setProfileOpen(true);
  };

  const savePartner = async (e) => {
    e.preventDefault();
    setSavingPartner(true);
    try {
      const payload = { ...partnerForm, sharePercentage: Number(partnerForm.sharePercentage) || 0 };
      if (editingPartner) {
        await api.put(`/partners/${editingPartner._id}`, payload);
        toast.success('Partner updated', `${payload.name} saved.`);
      } else {
        await api.post('/partners', payload);
        toast.success('Partner added', `${payload.name} can now receive payouts.`);
      }
      setProfileOpen(false);
      await load();
    } catch (err) {
      toast.error('Could not save partner', getErrorMessage(err));
    } finally {
      setSavingPartner(false);
    }
  };

  const removePartner = async () => {
    setRemovingPartner(true);
    try {
      await api.delete(`/partners/${deletingPartner._id}`);
      toast.success('Partner deleted', `${deletingPartner.name} was removed.`);
      setDeletingPartner(null);
      await load();
    } catch (err) {
      toast.error('Could not delete partner', getErrorMessage(err));
    } finally {
      setRemovingPartner(false);
    }
  };

  const openPayout = (partnerId = '', payout = null) => {
    setEditingPayout(payout);
    setPayoutForm(
      payout
        ? {
            partnerId: String(payout.partner?._id || payout.partner || ''),
            amount: String(payout.amount),
            paymentDateBs: payout.paymentDateBs,
            paymentMethod: payout.paymentMethod || 'cash',
            referenceNote: payout.referenceNote || '',
            forMonthYear: payout.forMonthYear || '',
          }
        : { ...EMPTY_PAYOUT, paymentDateBs: todayBs(), partnerId: partnerId || partners[0]?._id || '' }
    );
    setPayoutOpen(true);
  };

  const savePayout = async (e) => {
    e.preventDefault();
    setSavingPayout(true);
    try {
      const payload = { ...payoutForm, amount: Number(payoutForm.amount) };
      if (editingPayout) {
        await api.put(`/partner-payouts/${editingPayout._id}`, payload);
        toast.success('Payout updated', `${npr(payload.amount)} saved.`);
      } else {
        await api.post('/partner-payouts', payload);
        toast.success('Payout recorded', `${npr(payload.amount)} paid to a partner.`);
      }
      setPayoutOpen(false);
      await load();
    } catch (err) {
      toast.error('Could not save payout', getErrorMessage(err));
    } finally {
      setSavingPayout(false);
    }
  };

  const removePayout = async () => {
    setRemovingPayout(true);
    try {
      await api.delete(`/partner-payouts/${deletingPayout._id}`);
      toast.success('Payout deleted', 'The payout record was removed.');
      setDeletingPayout(null);
      await load();
    } catch (err) {
      toast.error('Could not delete payout', getErrorMessage(err));
    } finally {
      setRemovingPayout(false);
    }
  };

  if (loading) return <PageSkeleton />;

  if (!isAdmin) {
    return (
      <Card>
        <EmptyState
          icon={Users}
          title="Admin access required"
          description="Only the landlord / administrator can view partner payouts."
        />
      </Card>
    );
  }

  const partnerOne = partners[0];
  const partnerTwo = partners[1];

  const cards = [
    { label: 'Total paid to all partners', value: summary.totalPaid, icon: Wallet, tone: 'from-brand-500 to-violet-500 shadow-brand-500/25' },
    {
      label: partnerOne ? `Paid to ${partnerOne.name}` : 'Paid to partner 1',
      value: partnerOne?.totalPaid || 0,
      icon: HandCoins,
      tone: 'from-emerald-500 to-teal-500 shadow-emerald-500/25',
    },
    {
      label: partnerTwo ? `Paid to ${partnerTwo.name}` : 'Paid to partner 2',
      value: partnerTwo?.totalPaid || 0,
      icon: HandCoins,
      tone: 'from-amber-500 to-orange-500 shadow-amber-500/25',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Landlord / admin"
        title="Partners & payouts"
        subtitle="Track each partner's share and every payout you make, in Bikram Sambat dates."
        icon={HandCoins}
        action={
          <>
            <Button variant="secondary" icon={Plus} onClick={openCreatePartner}>
              Add partner
            </Button>
            <Button icon={HandCoins} onClick={() => openPayout()} disabled={partners.length === 0}>
              Record payout
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.label} className="relative overflow-hidden p-5">
            <div className="flex items-start justify-between">
              <div className="min-w-0">
                <p className="truncate text-[12px] font-semibold uppercase tracking-wider text-slate-400">{card.label}</p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{npr(card.value)}</p>
              </div>
              <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg', card.tone)}>
                <card.icon size={20} strokeWidth={2.1} />
              </span>
            </div>
            <p className="mt-3 text-xs text-slate-400">Lifetime payout total</p>
          </Card>
        ))}
      </div>

      {/* Partner profiles */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h3 className="section-title">Partner profiles</h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Names, contacts and profit share.</p>
          </div>
          <Button variant="soft" size="sm" icon={Plus} onClick={openCreatePartner}>
            Add
          </Button>
        </div>

        {partners.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No partners yet"
            description="Add your two partners, then record payouts against each profile."
            action={
              <Button icon={Plus} onClick={openCreatePartner}>
                Add first partner
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
            {partners.map((partner) => (
              <div
                key={partner._id}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={partner.name} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-slate-900 dark:text-white">{partner.name}</p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {partner.phone || partner.email || 'No contact yet'}
                      </p>
                    </div>
                  </div>
                  <Badge tone={partner.isActive ? 'active' : 'inactive'} dot>
                    {partner.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-white p-2.5 text-center dark:bg-slate-900">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Share</p>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{partner.sharePercentage || 0}%</p>
                  </div>
                  <div className="border-l border-slate-100 dark:border-slate-800">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Paid</p>
                    <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{npr(partner.totalPaid || 0)}</p>
                  </div>
                </div>

                {partner.notes ? (
                  <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{partner.notes}</p>
                ) : null}

                <div className="mt-3 flex items-center justify-between">
                  <Button size="xs" variant="soft" icon={HandCoins} onClick={() => openPayout(partner._id)}>
                    Pay
                  </Button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditPartner(partner)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-slate-700 dark:hover:bg-slate-800"
                      title="Edit partner"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingPartner(partner)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                      title="Delete partner"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Ledger */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-end lg:justify-between dark:border-slate-800">
          <div>
            <h3 className="section-title">Payout ledger</h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {filteredPayouts.length} payout{filteredPayouts.length === 1 ? '' : 's'} · {npr(filteredTotal)}
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:flex lg:items-end">
            <Field label="Partner" className="lg:w-44">
              <Select value={filterPartner} onChange={(e) => setFilterPartner(e.target.value)} className="h-10 py-0 text-[13px]">
                <option value="">All partners</option>
                {partners.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="From (BS)" className="lg:w-[230px]">
              <BsDatePicker value={filterFrom} onChange={setFilterFrom} />
            </Field>
            <Field label="To (BS)" className="lg:w-[230px]">
              <BsDatePicker value={filterTo} onChange={setFilterTo} />
            </Field>
            <Button
              variant="ghost"
              size="sm"
              icon={X}
              onClick={() => {
                setFilterPartner('');
                setFilterFrom('');
                setFilterTo('');
              }}
              className="mb-0.5"
            >
              Clear
            </Button>
          </div>
        </div>

        {filteredPayouts.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No payouts found"
            description={payouts.length === 0 ? 'Record the first partner payout to start the ledger.' : 'Try another partner or date range.'}
            action={
              payouts.length === 0 && partners.length > 0 ? (
                <Button icon={HandCoins} onClick={() => openPayout()}>
                  Record payout
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px]">
              <thead className="bg-slate-50/70 dark:bg-slate-900">
                <tr className="border-b border-slate-100 dark:border-slate-800">
                  <th className="table-head">Date paid (BS)</th>
                  <th className="table-head">Partner</th>
                  <th className="table-head text-right">Amount</th>
                  <th className="table-head">Method</th>
                  <th className="table-head">Remarks</th>
                  <th className="table-head text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayouts.map((payout) => (
                  <tr
                    key={payout._id}
                    className="border-b border-slate-50 transition last:border-0 hover:bg-slate-50/70 dark:border-slate-800/60 dark:hover:bg-slate-800/30"
                  >
                    <td className="table-cell whitespace-nowrap">
                      <p className="text-[12px] font-medium">{formatBsShort(payout.paymentDateBs)}</p>
                      {payout.forMonthYear ? (
                        <p className="text-[10px] text-slate-400">For {payout.forMonthYear}</p>
                      ) : null}
                    </td>
                    <td className="table-cell">
                      <p className="text-[12.5px] font-semibold text-slate-800 dark:text-slate-100">{payout.partnerName}</p>
                    </td>
                    <td className="table-cell text-right text-[12.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {npr(payout.amount)}
                    </td>
                    <td className="table-cell">
                      <Badge tone="brand">{METHOD_LABELS[payout.paymentMethod] || payout.paymentMethod}</Badge>
                    </td>
                    <td className="table-cell max-w-[260px] truncate text-[12px] text-slate-500 dark:text-slate-400">
                      {payout.referenceNote || '—'}
                    </td>
                    <td className="table-cell">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openPayout('', payout)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                          title="Edit payout"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingPayout(payout)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                          title="Delete payout"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Partner profile modal */}
      <Modal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title={editingPartner ? 'Edit partner' : 'Add partner'}
        subtitle="Partners share the rent profit. Keep their contact details current."
        icon={UserRound}
        footer={
          <>
            <Button variant="secondary" onClick={() => setProfileOpen(false)} disabled={savingPartner}>
              Cancel
            </Button>
            <Button type="submit" form="partner-form" loading={savingPartner} icon={editingPartner ? null : Plus}>
              {editingPartner ? 'Save changes' : 'Add partner'}
            </Button>
          </>
        }
      >
        <form id="partner-form" onSubmit={savePartner} className="space-y-4">
          <Field label="Partner name" required htmlFor="partner-name">
            <Input
              id="partner-name"
              value={partnerForm.name}
              onChange={(e) => setPartnerForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Ramesh Karki"
              required
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone" htmlFor="partner-phone">
              <Input
                id="partner-phone"
                value={partnerForm.phone}
                onChange={(e) => setPartnerForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="98XXXXXXXX"
              />
            </Field>
            <Field label="Email" htmlFor="partner-email">
              <Input
                id="partner-email"
                type="email"
                value={partnerForm.email}
                onChange={(e) => setPartnerForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="partner@example.com"
              />
            </Field>
          </div>
          <Field label="Share percentage" htmlFor="partner-share" hint="0–100% of the profit share agreement.">
            <Input
              id="partner-share"
              type="number"
              min="0"
              max="100"
              value={partnerForm.sharePercentage}
              onChange={(e) => setPartnerForm((f) => ({ ...f, sharePercentage: e.target.value }))}
            />
          </Field>
          <Field label="Notes" htmlFor="partner-notes">
            <Textarea
              id="partner-notes"
              rows={2}
              value={partnerForm.notes}
              onChange={(e) => setPartnerForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Agreement details, bank info, anything useful"
            />
          </Field>
          <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-3 dark:border-slate-800">
            <span className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">Active partner</span>
            <input
              type="checkbox"
              checked={partnerForm.isActive}
              onChange={(e) => setPartnerForm((f) => ({ ...f, isActive: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
          </label>
        </form>
      </Modal>

      {/* Payout modal */}
      <Modal
        open={payoutOpen}
        onClose={() => setPayoutOpen(false)}
        title={editingPayout ? 'Edit payout' : 'Record partner payout'}
        subtitle="Enter the amount you paid and the Bikram Sambat date."
        icon={HandCoins}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayoutOpen(false)} disabled={savingPayout}>
              Cancel
            </Button>
            <Button type="submit" form="payout-form" loading={savingPayout} icon={HandCoins}>
              {editingPayout ? 'Save changes' : 'Record payout'}
            </Button>
          </>
        }
      >
        <form id="payout-form" onSubmit={savePayout} className="space-y-4">
          <Field label="Partner" required htmlFor="payout-partner">
            <Select
              id="payout-partner"
              value={payoutForm.partnerId}
              onChange={(e) => setPayoutForm((f) => ({ ...f, partnerId: e.target.value }))}
              required
            >
              <option value="">Select a partner</option>
              {partners.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount paid (NPR)" required htmlFor="payout-amount">
              <Input
                id="payout-amount"
                type="number"
                min="1"
                value={payoutForm.amount}
                onChange={(e) => setPayoutForm((f) => ({ ...f, amount: e.target.value }))}
                placeholder="15000"
                required
              />
            </Field>
            <Field label="Date paid (BS)" required>
              <BsDatePicker
                value={payoutForm.paymentDateBs}
                onChange={(v) => setPayoutForm((f) => ({ ...f, paymentDateBs: v }))}
              />
            </Field>
          </div>

          <Field label="Payment method">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {METHODS.map((m) => {
                const active = payoutForm.paymentMethod === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setPayoutForm((f) => ({ ...f, paymentMethod: m.value }))}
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
            <Field label="For month (optional)" htmlFor="payout-month" hint="Example: 2082-08 or Shrawan 2082">
              <Input
                id="payout-month"
                value={payoutForm.forMonthYear}
                onChange={(e) => setPayoutForm((f) => ({ ...f, forMonthYear: e.target.value }))}
                placeholder="2082-08"
              />
            </Field>
            <Field label="Remarks / note" htmlFor="payout-note">
              <Input
                id="payout-note"
                value={payoutForm.referenceNote}
                onChange={(e) => setPayoutForm((f) => ({ ...f, referenceNote: e.target.value }))}
                placeholder="Transaction ID or note"
              />
            </Field>
          </div>

          <p className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
            <Percent size={13} className="mt-0.5 shrink-0" />
            Payouts are accounting records. Check the partner and amount before saving.
          </p>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingPartner)}
        onClose={() => setDeletingPartner(null)}
        onConfirm={removePartner}
        loading={removingPartner}
        title={`Delete ${deletingPartner?.name || 'partner'}?`}
        message="This removes the partner profile. A partner with payout records cannot be deleted — mark them inactive instead."
        confirmLabel="Delete partner"
      />

      <ConfirmDialog
        open={Boolean(deletingPayout)}
        onClose={() => setDeletingPayout(null)}
        onConfirm={removePayout}
        loading={removingPayout}
        title="Delete this payout?"
        message="This removes the payout record from the partner ledger. This action cannot be undone."
        confirmLabel="Delete payout"
      />
    </div>
  );
}
