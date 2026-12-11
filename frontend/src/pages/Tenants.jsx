import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Droplets,
  FileSignature,
  LogOut,
  Mail,
  Pencil,
  Phone,
  Plus,
  ReceiptText,
  RefreshCw,
  SearchX,
  Trash2,
  TrendingUp,
  TriangleAlert,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { Skeleton, TableSkeleton } from '../components/ui/Skeleton';
import SearchInput from '../components/ui/SearchInput';
import Badge, { StatusBadge } from '../components/ui/Badge';
import Segmented from '../components/ui/Segmented';
import Avatar from '../components/ui/Avatar';
import BsDatePicker from '../components/BsDatePicker';
import TenantRentDetails from '../components/tenant/TenantRentDetails';
import { Field, Input, Select, Textarea } from '../components/ui/Field';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { cn, npr } from '../lib/format';
import { formatBsShort, todayBs } from '../lib/bs';

const emptyForm = () => ({
  name: '',
  phone: '',
  email: '',
  idType: 'citizenship',
  idNumber: '',
  permanentAddress: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  property: '',
  room: '',
  originalRent: '',
  waterEnabled: true,
  waterCharge: 200,
  dueDay: 5,
  leaseStartBs: todayBs(),
  leaseEndBs: '',
  notes: '',
  prorateFirstMonth: false,
  status: 'active',
  movedOutBs: todayBs(),
  movedOutReason: '',
});

export default function Tenants() {
  const [params, setParams] = useSearchParams();
  const propertyFilter = params.get('property') || '';
  const navigate = useNavigate();
  const [tenants, setTenants] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [properties, setProperties] = useState([]);
  const [settings, setSettings] = useState({ defaultWaterCharge: 200, waterEnabledByDefault: true });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('active');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailTab, setDetailTab] = useState('profile');
  const [detailLoading, setDetailLoading] = useState(false);
  const [ledgerSummary, setLedgerSummary] = useState(null);
  const [moveOut, setMoveOut] = useState(null);
  const [movingOut, setMovingOut] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [removing, setRemoving] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [tenantRes, roomRes, propRes, settingsRes] = await Promise.all([
        api.get('/tenants'),
        api.get('/rooms'),
        api.get('/properties'),
        api.get('/settings'),
      ]);
      setTenants(tenantRes.data);
      setRooms(roomRes.data);
      setProperties(propRes.data);
      setSettings(settingsRes.data.settings);
    } catch (err) {
      toast.error('Could not load tenants', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((t) => {
      if (status !== 'all' && t.status !== status) return false;
      if (propertyFilter && String(t.property?._id || t.property) !== propertyFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.phone.includes(q) ||
        t.tenantCode.toLowerCase().includes(q) ||
        String(t.roomNumber || '').toLowerCase().includes(q)
      );
    });
  }, [tenants, status, propertyFilter, search]);

  const counts = useMemo(
    () => ({
      all: tenants.length,
      active: tenants.filter((t) => t.status === 'active').length,
      'moved-out': tenants.filter((t) => t.status === 'moved-out').length,
    }),
    [tenants]
  );

  const availableRooms = useMemo(() => {
    const currentRoomId = editing ? String(editing.room?._id || editing.room) : '';
    return rooms.filter(
      (r) => r.status === 'vacant' || r.status === 'reserved' || String(r._id) === currentRoomId
    );
  }, [rooms, editing]);

  const roomsForProperty = useMemo(() => {
    if (!form.property) return [];
    return availableRooms.filter((r) => String(r.property?._id || r.property) === String(form.property));
  }, [availableRooms, form.property]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...emptyForm(),
      property: propertyFilter || properties[0]?._id || '',
      waterCharge: settings.defaultWaterCharge ?? 200,
      waterEnabled: settings.waterEnabledByDefault !== false,
    });
    setFormOpen(true);
  };

  const openEdit = (tenant) => {
    setEditing(tenant);
    setForm({
      ...emptyForm(),
      name: tenant.name || '',
      phone: tenant.phone || '',
      email: tenant.email || '',
      idType: tenant.idType || 'citizenship',
      idNumber: tenant.idNumber || '',
      permanentAddress: tenant.permanentAddress || '',
      emergencyContactName: tenant.emergencyContactName || '',
      emergencyContactPhone: tenant.emergencyContactPhone || '',
      property: tenant.property?._id || tenant.property || '',
      room: tenant.room?._id || tenant.room || '',
      originalRent: tenant.originalRent ?? '',
      waterEnabled: tenant.waterEnabled !== false,
      waterCharge: tenant.waterCharge ?? 200,
      dueDay: tenant.dueDay ?? 5,
      leaseStartBs: tenant.leaseStartBs || todayBs(),
      leaseEndBs: tenant.leaseEndBs || '',
      notes: tenant.notes || '',
      status: tenant.status || 'active',
    });
    setFormOpen(true);
  };

  const set = (key) => (e) => {
    const value = e?.target?.type === 'checkbox' ? e.target.checked : e?.target?.value ?? e;
    setForm((f) => ({ ...f, [key]: value }));
  };

  const onPropertyChange = (e) => {
    setForm((f) => ({ ...f, property: e.target.value, room: '', originalRent: '' }));
  };

  const onRoomChange = (e) => {
    const roomId = e.target.value;
    const room = rooms.find((r) => String(r._id) === String(roomId));
    setForm((f) => ({
      ...f,
      room: roomId,
      originalRent: room ? Number(room.rentAmount) : f.originalRent,
    }));
  };

  const payload = () => ({
    ...form,
    originalRent: Number(form.originalRent) || 0,
    waterCharge: Number(form.waterCharge) || 0,
    dueDay: Number(form.dueDay) || 5,
    waterEnabled: Boolean(form.waterEnabled),
  });

  const requestPreview = async (e) => {
    e?.preventDefault();
    setPreviewing(true);
    try {
      const { data } = await api.post('/tenants/preview', payload());
      setPreviewData(data);
      setPreviewOpen(true);
      setFormOpen(false);
    } catch (err) {
      toast.error('Cannot preview this registration', getErrorMessage(err));
    } finally {
      setPreviewing(false);
    }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/tenants/${editing._id}`, {
        ...payload(),
        status: form.status,
        movedOutBs: form.status === 'moved-out' ? form.movedOutBs : undefined,
        movedOutReason: form.movedOutReason,
      });
      toast.success('Tenant updated', `${form.name} saved.`);
      setFormOpen(false);
      setDetail(null);
      await load();
    } catch (err) {
      toast.error('Could not save tenant', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const recalcPreview = async () => {
    setPreviewing(true);
    try {
      const { data } = await api.post('/tenants/preview', payload());
      setPreviewData(data);
    } catch (err) {
      toast.error('Recalculation failed', getErrorMessage(err));
    } finally {
      setPreviewing(false);
    }
  };

  const confirmRegistration = async () => {
    setSaving(true);
    try {
      const { data } = await api.post('/tenants', payload());
      toast.success(
        'Tenant registered',
        `${data.summary.tenantCode} · ${data.summary.monthsGenerated} historical bill(s) · ${npr(data.summary.totalDue)} due`
      );
      setPreviewOpen(false);
      setPreviewData(null);
      setForm(emptyForm());
      await load();
    } catch (err) {
      toast.error('Registration failed', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (tenant) => {
    setDetailTab('profile');
    setLedgerSummary(null);
    setDetail({ _id: tenant._id, name: tenant.name, loading: true });
    setDetailLoading(true);
    try {
      const { data } = await api.get(`/tenants/${tenant._id}`);
      setDetail(data);
      try {
        const { data: summary } = await api.get(`/tenants/${tenant._id}/ledger-summary`);
        setLedgerSummary(summary);
      } catch {
        setLedgerSummary(null);
      }
    } catch (err) {
      toast.error('Could not load tenant', getErrorMessage(err));
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setDetail(null);
    setDetailTab('profile');
    setLedgerSummary(null);
  };

  const confirmMoveOut = async () => {
    setMovingOut(true);
    try {
      await api.put(`/tenants/${moveOut._id}`, {
        status: 'moved-out',
        movedOutBs: moveOut.movedOutBs,
        movedOutReason: moveOut.movedOutReason,
      });
      toast.success('Tenant moved out', 'Room is vacant again. Historical bills remain intact.');
      setMoveOut(null);
      closeDetail();
      await load();
    } catch (err) {
      toast.error('Could not update tenant', getErrorMessage(err));
    } finally {
      setMovingOut(false);
    }
  };

  const removeTenant = async () => {
    setRemoving(true);
    try {
      await api.delete(`/tenants/${deleting._id}`);
      toast.success('Tenant removed', 'No financial records existed for this tenant.');
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error('Could not remove tenant', getErrorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  const preview = previewData?.preview;
  const warnings = previewData?.warnings;
  const conflicts = Boolean(warnings?.phoneConflict || warnings?.roomConflict);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="Tenants"
        subtitle="Register tenants with a full BS history preview, compounding rent increments and water charges."
        icon={Users}
        action={
          <>
            <SearchInput value={search} onChange={setSearch} placeholder="Search name, phone, code…" />
            <Button
              icon={Plus}
              onClick={openCreate}
              disabled={properties.length === 0}
              title={properties.length === 0 ? 'Add a property and rooms first' : undefined}
            >
              Add tenant
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'active', label: 'Active', count: counts.active },
            { value: 'moved-out', label: 'Moved out', count: counts['moved-out'] },
            { value: 'all', label: 'Everyone', count: counts.all },
          ]}
        />
        <div className="flex items-center gap-2">
          <Building2 size={15} className="text-slate-400" />
          <Select
            value={propertyFilter}
            onChange={(e) => (e.target.value ? setParams({ property: e.target.value }) : setParams({}))}
            className="h-9 min-w-[180px] py-0 text-[13px]"
          >
            <option value="">All properties</option>
            {properties.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={7} cols={6} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={search || status !== 'active' || propertyFilter ? SearchX : Users}
            title={tenants.length === 0 ? 'No tenants yet' : 'No tenants match this view'}
            description={
              tenants.length === 0
                ? 'Register a tenant with a BS lease start — historical bills are generated in a single preview.'
                : 'Try changing the filter or search term.'
            }
            action={
              tenants.length === 0 ? (
                <Button
                  icon={Plus}
                  onClick={openCreate}
                  disabled={properties.length === 0}
                  title={properties.length === 0 ? 'Add a property and rooms first' : undefined}
                >
                  Add tenant
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setStatus('all');
                    setParams({});
                  }}
                >
                  Reset filters
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="bg-slate-50/70 dark:bg-slate-900">
                <tr className="border-b border-slate-100 dark:border-slate-800">
                  <th className="table-head">Tenant</th>
                  <th className="table-head">Room</th>
                  <th className="table-head">Current rent</th>
                  <th className="table-head">Water</th>
                  <th className="table-head">Outstanding</th>
                  <th className="table-head">Next increment</th>
                  <th className="table-head text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr
                    key={t._id}
                    onClick={() => openDetail(t)}
                    className="cursor-pointer border-b border-slate-50 transition last:border-0 hover:bg-slate-50/70 dark:border-slate-800/60 dark:hover:bg-slate-800/30"
                  >
                    <td className="table-cell">
                      <div className="flex items-center gap-3">
                        <Avatar name={t.name} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-slate-100">{t.name}</p>
                            {t.isOverdue ? <Badge tone="overdue">Overdue</Badge> : null}
                          </div>
                          <p className="flex items-center gap-1 text-[11px] text-slate-400">
                            {t.tenantCode} · <Phone size={10} /> {t.phone}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell">
                      <p className="text-[13px] font-medium text-slate-700 dark:text-slate-200">{t.roomNumber || '—'}</p>
                      <p className="text-[11px] text-slate-400">{t.propertyName}</p>
                    </td>
                    <td className="table-cell">
                      <p className="font-medium">{npr(t.monthlyRent)}</p>
                      <p className="text-[10px] text-slate-400">
                        original {npr(t.originalRent)}
                        {t.incrementsCompleted ? ` · ${t.incrementsCompleted} increment(s)` : ''}
                      </p>
                    </td>
                    <td className="table-cell">
                      {t.waterEnabled ? (
                        <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                          <Droplets size={11} /> {npr(t.waterCharge)}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Off</span>
                      )}
                    </td>
                    <td className="table-cell">
                      {t.outstanding > 0 ? (
                        <span className="font-semibold text-rose-600 dark:text-rose-400">{npr(t.outstanding)}</span>
                      ) : (
                        <span className="font-medium text-emerald-600 dark:text-emerald-400">Clear</span>
                      )}
                    </td>
                    <td className="table-cell">
                      {t.status === 'active' && t.nextIncrement ? (
                        <>
                          <p className="text-[12px]">{formatBsShort(t.nextIncrement.effectiveBs)}</p>
                          <p className="text-[10px] text-slate-400">{npr(t.monthlyRent * 1.1)} est.</p>
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </td>
                    <td className="table-cell">
                      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="xs" icon={Wallet} onClick={() => openDetail(t)}>
                          View
                        </Button>
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                          title="Edit tenant"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(t)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                          title="Remove tenant"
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

      {/* Create / edit form */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Register a tenant'}
        subtitle={
          editing
            ? 'Update contact, room, water, due day or lease end.'
            : 'A live preview of historical BS rent appears before anything is saved.'
        }
        icon={UserRound}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={previewing || saving}>
              Cancel
            </Button>
            {editing ? (
              <Button type="submit" form="tenant-form" loading={saving}>
                Save changes
              </Button>
            ) : (
              <Button type="submit" form="tenant-form" loading={previewing} icon={FileSignature}>
                Preview registration
              </Button>
            )}
          </>
        }
      >
        <form id="tenant-form" onSubmit={editing ? saveEdit : requestPreview} className="space-y-5">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Personal details</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required htmlFor="t-name">
                <Input id="t-name" value={form.name} onChange={set('name')} placeholder="Anish Thapa" required />
              </Field>
              <Field label="Phone" required htmlFor="t-phone">
                <Input id="t-phone" value={form.phone} onChange={set('phone')} placeholder="98XXXXXXXX" required />
              </Field>
              <Field label="Email" htmlFor="t-email">
                <Input id="t-email" type="email" value={form.email} onChange={set('email')} placeholder="optional" />
              </Field>
              <Field label="Permanent address" htmlFor="t-address">
                <Input id="t-address" value={form.permanentAddress} onChange={set('permanentAddress')} placeholder="Sundhara, Kathmandu" />
              </Field>
              <Field label="ID type" htmlFor="t-idtype">
                <Select id="t-idtype" value={form.idType} onChange={set('idType')}>
                  <option value="citizenship">Citizenship</option>
                  <option value="passport">Passport</option>
                  <option value="license">Driving license</option>
                  <option value="national-id">National ID</option>
                  <option value="other">Other</option>
                </Select>
              </Field>
              <Field label="ID number" htmlFor="t-idnumber">
                <Input id="t-idnumber" value={form.idNumber} onChange={set('idNumber')} placeholder="SW-0870" />
              </Field>
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Tenancy & rent</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Property" required htmlFor="t-property">
                <Select id="t-property" value={form.property} onChange={onPropertyChange} required>
                  <option value="">Select property</option>
                  {properties.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Room" required htmlFor="t-room" hint={form.property && roomsForProperty.length === 0 ? 'No vacant rooms here.' : undefined}>
                <Select id="t-room" value={form.room} onChange={onRoomChange} required disabled={!form.property}>
                  <option value="">Select room</option>
                  {roomsForProperty.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.roomNumber} · {r.type} · {npr(r.rentAmount)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Original monthly rent (NPR)" required htmlFor="t-rent" hint="10% compounds every 24 months.">
                <Input id="t-rent" type="number" min="0" value={form.originalRent} onChange={set('originalRent')} required />
              </Field>
              <Field label="Rent due day (BS 1–32)" htmlFor="t-dueday" hint="Clamped to the last day of short months.">
                <Input id="t-dueday" type="number" min="1" max="32" value={form.dueDay} onChange={set('dueDay')} />
              </Field>
              <Field label="Lease start (BS)" required>
                <BsDatePicker value={form.leaseStartBs} onChange={(v) => setForm((f) => ({ ...f, leaseStartBs: v }))} disabled={Boolean(editing)} />
              </Field>
              <Field label="Lease end (BS, optional)">
                {form.leaseEndBs ? (
                  <div className="space-y-1.5">
                    <BsDatePicker value={form.leaseEndBs} onChange={(v) => setForm((f) => ({ ...f, leaseEndBs: v }))} />
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, leaseEndBs: '' }))}
                      className="text-[11px] font-semibold text-rose-500 hover:text-rose-600"
                    >
                      Remove end date · open-ended lease
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, leaseEndBs: todayBs() }))}
                    className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 text-[11px] font-semibold text-slate-500 transition hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:text-slate-400"
                  >
                    + Set an end date
                  </button>
                )}
              </Field>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <label className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[12px] font-semibold text-slate-700 dark:text-slate-200">
                  <Droplets size={14} className="text-sky-500" /> Water charge enabled
                </span>
                <input
                  type="checkbox"
                  checked={form.waterEnabled}
                  onChange={(e) => setForm((f) => ({ ...f, waterEnabled: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
              </label>
              {form.waterEnabled ? (
                <div className="mt-3">
                  <Field label="Monthly water charge (NPR)" htmlFor="t-water">
                    <Input id="t-water" type="number" min="0" value={form.waterCharge} onChange={set('waterCharge')} />
                  </Field>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Water is billed separately and never increased by rent increments.
                  </p>
                </div>
              ) : null}
            </div>

            {!editing ? (
              <label className="mt-3 flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/40">
                <input
                  type="checkbox"
                  checked={form.prorateFirstMonth}
                  onChange={(e) => setForm((f) => ({ ...f, prorateFirstMonth: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span>
                  <span className="block text-[12px] font-semibold text-slate-700 dark:text-slate-200">
                    Prorate the first month
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Mid-month move-ins pay rent for the remaining days only. Full rent is the default.
                  </span>
                </span>
              </label>
            ) : null}
          </div>

          {editing ? (
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Status</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Tenancy status" htmlFor="t-status">
                  <Select id="t-status" value={form.status} onChange={set('status')}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="moved-out">Moved out</option>
                  </Select>
                </Field>
                {form.status === 'moved-out' ? (
                  <>
                    <Field label="Move-out date (BS)">
                      <BsDatePicker value={form.movedOutBs} onChange={(v) => setForm((f) => ({ ...f, movedOutBs: v }))} />
                    </Field>
                    <Field label="Move-out reason" htmlFor="t-reason" className="sm:col-span-2">
                      <Input id="t-reason" value={form.movedOutReason} onChange={set('movedOutReason')} placeholder="e.g. relocated for work" />
                    </Field>
                  </>
                ) : null}
              </div>
            </div>
          ) : null}

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Emergency contact</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Contact name" htmlFor="t-ecname">
                <Input id="t-ecname" value={form.emergencyContactName} onChange={set('emergencyContactName')} />
              </Field>
              <Field label="Contact phone" htmlFor="t-ecphone">
                <Input id="t-ecphone" value={form.emergencyContactPhone} onChange={set('emergencyContactPhone')} />
              </Field>
            </div>
          </div>

          <Field label="Notes" htmlFor="t-notes">
            <Textarea id="t-notes" rows={2} value={form.notes} onChange={set('notes')} placeholder="Optional notes" />
          </Field>
        </form>
      </Modal>

      {/* Registration preview */}
      <Modal
        open={previewOpen}
        onClose={() => {
          setPreviewOpen(false);
          setFormOpen(true);
        }}
        title="Preview registration"
        subtitle="Nothing is saved until you confirm."
        icon={FileSignature}
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPreviewOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button
              variant="ghost"
              icon={RefreshCw}
              onClick={recalcPreview}
              loading={previewing}
              disabled={saving}
            >
              Recalculate
            </Button>
            <Button
              onClick={confirmRegistration}
              loading={saving}
              disabled={conflicts || !preview}
              icon={CheckCircle2}
            >
              Confirm registration
            </Button>
          </>
        }
      >
        {!preview ? (
          <div className="space-y-3">
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        ) : (
          <div className="space-y-4">
            {conflicts ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[12px] text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                <p className="flex items-center gap-1.5 font-semibold">
                  <TriangleAlert size={13} /> Cannot register yet
                </p>
                {warnings.phoneConflict ? (
                  <p className="mt-1">
                    Phone already belongs to {warnings.phoneConflictWith?.tenantCode} ({warnings.phoneConflictWith?.name}).
                  </p>
                ) : null}
                {warnings.roomConflict ? <p className="mt-1">Room is currently {warnings.roomStatus}.</p> : null}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Property / room</p>
                <p className="mt-0.5 text-[13px] font-semibold text-slate-900 dark:text-white">
                  {previewData.property?.name}
                </p>
                <p className="text-[11px] text-slate-500">Room {previewData.room?.roomNumber}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Lease start (BS)</p>
                <p className="mt-0.5 text-[13px] font-semibold text-slate-900 dark:text-white">{formatBsShort(form.leaseStartBs)}</p>
                <p className="text-[11px] text-slate-500">{form.leaseEndBs ? `ends ${formatBsShort(form.leaseEndBs)}` : 'open-ended'}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Applicable rent now</p>
                <p className="mt-0.5 text-[13px] font-semibold text-slate-900 dark:text-white">{npr(preview.currentRent)}</p>
                <p className="text-[11px] text-slate-500">water {npr(preview.currentWater)}</p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              {[
                { label: 'Months generated', value: preview.count, raw: true },
                { label: 'Historical rent', value: npr(preview.totals.rent) },
                { label: 'Historical water', value: npr(preview.totals.water) },
                { label: 'Opening outstanding', value: npr(preview.totals.total) },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{s.label}</p>
                  <p className="mt-0.5 text-[13px] font-bold text-slate-900 dark:text-white">{s.raw ? s.value : s.value}</p>
                </div>
              ))}
            </div>

            {preview.increments?.length ? (
              <div className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <TrendingUp size={12} /> Completed increments
                </p>
                <div className="space-y-1.5">
                  {preview.increments.map((row) => (
                    <div key={row.incrementNumber} className="flex items-center justify-between text-[12px]">
                      <span className="text-slate-500 dark:text-slate-400">
                        #{row.incrementNumber} · {formatBsShort(row.effectiveBs)}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {npr(row.previousRent)} → {npr(row.newRent)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Historical BS months to be generated ({preview.count})
              </p>
              {preview.count === 0 ? (
                <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-[12px] text-slate-400 dark:bg-slate-800/40">
                  Lease starts in the current month — the running month is excluded from historical generation.
                </p>
              ) : (
                <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900">
                      <tr>
                        <th className="table-head">Month (BS)</th>
                        <th className="table-head text-right">Rent</th>
                        <th className="table-head text-right">Water</th>
                        <th className="table-head text-right">Total</th>
                        <th className="table-head">Due date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.months.map((m) => (
                        <tr key={m.period} className="border-t border-slate-100 dark:border-slate-800">
                          <td className="table-cell text-[12px] font-medium">
                            {m.label.en}
                            {m.prorated ? <span className="ml-1 text-[10px] text-amber-600">prorated</span> : null}
                          </td>
                          <td className="table-cell text-right text-[12px]">{npr(m.rent)}</td>
                          <td className="table-cell text-right text-[12px]">{npr(m.water)}</td>
                          <td className="table-cell text-right text-[12px] font-semibold">{npr(m.totalDue)}</td>
                          <td className="table-cell text-[11px]">
                            {formatBsShort(m.dueDateBs)}
                            {m.dueDayAdjusted ? <span className="ml-1 text-[10px] text-amber-600">clamped</span> : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white dark:bg-slate-800">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">Total opening due</p>
                <p className="text-[11px] text-white/60">Assuming no payments recorded yet</p>
              </div>
              <p className="text-xl font-bold">{npr(preview.totals.total)}</p>
            </div>
          </div>
        )}
      </Modal>

      {/* Tenant detail */}
      <Modal
        open={Boolean(detail)}
        onClose={closeDetail}
        title={detail?.name || 'Tenant'}
        subtitle={detail?.property?.name ? `${detail.room?.roomNumber || ''} · ${detail.property.name}` : 'Profile and rent history'}
        icon={UserRound}
        size="xl"
        footer={
          detail?._id ? (
            <>
              <Button
                variant="ghost"
                icon={LogOut}
                className="mr-auto text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                onClick={() =>
                  setMoveOut({
                    _id: detail._id,
                    name: detail.name,
                    movedOutBs: todayBs(),
                    movedOutReason: '',
                  })
                }
                disabled={detail.status === 'moved-out'}
              >
                Mark moved out
              </Button>
              <Button variant="secondary" icon={Pencil} onClick={() => openEdit(detail)}>
                Edit
              </Button>
              <Button icon={Wallet} onClick={() => navigate(`/rent?tenant=${detail._id}`)}>
                Collect rent
              </Button>
            </>
          ) : null
        }
      >
        {detailLoading || !detail || detail.loading ? (
          <div className="space-y-4">
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-col gap-4 rounded-2xl bg-slate-50 p-4 sm:flex-row sm:items-center dark:bg-slate-800/40">
              <Avatar name={detail.name} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{detail.name}</h3>
                  <StatusBadge status={detail.status} />
                  {detail.isOverdue ? <Badge tone="overdue" dot>Overdue</Badge> : null}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>{detail.tenantCode}</span>
                  <span className="flex items-center gap-1"><Phone size={11} /> {detail.phone}</span>
                  {detail.email ? <span className="flex items-center gap-1"><Mail size={11} /> {detail.email}</span> : null}
                  <span className="flex items-center gap-1"><CalendarClock size={11} /> Since {formatBsShort(detail.leaseStartBs)}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:text-right">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Current rent</p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{npr(detail.monthlyRent)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Outstanding</p>
                  <p className={cn('text-sm font-bold', detail.outstanding > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400')}>
                    {npr(detail.outstanding)}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Segmented
                value={detailTab}
                onChange={setDetailTab}
                options={[
                  { value: 'profile', label: 'Profile', icon: UserRound },
                  { value: 'rent', label: 'Rent Details', icon: ReceiptText },
                ]}
              />
              <p className="text-[11px] text-slate-400">
                {detailTab === 'profile' ? 'Tenancy, room and increment history.' : 'Billed, paid, pending and payments in one place.'}
              </p>
            </div>

            {detailTab === 'profile' ? (
              <>
                <div className="grid gap-3 sm:grid-cols-4">
                  {[
                    { label: 'Room', value: detail.room?.roomNumber || '—', sub: detail.room?.type || '' },
                    { label: 'Water', value: detail.waterEnabled ? npr(detail.waterCharge) : 'Disabled', sub: 'Monthly, never compounded' },
                    { label: 'Due day', value: `${detail.dueDay} BS`, sub: 'Clamped when short' },
                    { label: 'Next increment', value: detail.nextIncrement ? formatBsShort(detail.nextIncrement.effectiveBs) : '—', sub: detail.nextIncrement ? `+${detail.incrementSchedule?.[0]?.increasePercent ?? 10}%` : 'None queued' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{item.label}</p>
                      <p className="mt-0.5 text-[13px] font-bold text-slate-800 dark:text-slate-100">{item.value}</p>
                      <p className="text-[10px] text-slate-400">{item.sub}</p>
                    </div>
                  ))}
                </div>

                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                    <TrendingUp size={14} /> Rent increment history
                  </h4>
                  {detail.history?.length ? (
                    <div className="space-y-2">
                      {detail.history.map((h) => (
                        <div key={h._id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3 py-2.5 text-[12px] dark:border-slate-800">
                          <div>
                            <p className="font-semibold text-slate-700 dark:text-slate-200">
                              Increment #{h.incrementNumber} · {h.increasePercent}%
                            </p>
                            <p className="text-[10px] text-slate-400">Effective {formatBsShort(h.effectiveBs)}</p>
                          </div>
                          <p className="font-semibold text-slate-800 dark:text-slate-100">
                            {npr(h.previousRent)} → {npr(h.newRent)}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-xl bg-slate-50 px-3 py-3 text-center text-[11px] text-slate-400 dark:bg-slate-800/40">
                      No increments yet — first 10% applies after 24 completed months.
                    </p>
                  )}
                </div>
              </>
            ) : (
              <TenantRentDetails tenant={detail} summary={ledgerSummary} />
            )}
          </div>
        )}
      </Modal>

      {/* Move out */}
      <Modal
        open={Boolean(moveOut)}
        onClose={() => setMoveOut(null)}
        title={`Move out ${moveOut?.name || ''}`}
        subtitle="The room becomes vacant. All historical bills and payments stay untouched."
        icon={LogOut}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setMoveOut(null)} disabled={movingOut}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmMoveOut} loading={movingOut}>
              Confirm move out
            </Button>
          </>
        }
      >
        {moveOut ? (
          <div className="space-y-4">
            <Field label="Move-out date (BS)">
              <BsDatePicker value={moveOut.movedOutBs} onChange={(v) => setMoveOut((m) => ({ ...m, movedOutBs: v }))} />
            </Field>
            <Field label="Reason" hint="Stored in the tenant record and automation log.">
              <Input
                value={moveOut.movedOutReason}
                onChange={(e) => setMoveOut((m) => ({ ...m, movedOutReason: e.target.value }))}
                placeholder="e.g. relocated for work"
              />
            </Field>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={removeTenant}
        loading={removing}
        title={`Remove ${deleting?.name || 'tenant'}?`}
        message="Only tenants without any rent bill or payment can be deleted. Use “Mark moved out” to preserve history."
        confirmLabel="Remove tenant"
      />
    </div>
  );
}
