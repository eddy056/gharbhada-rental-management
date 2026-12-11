import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bath,
  Building2,
  Car,
  DoorOpen,
  Droplets,
  Layers,
  Pencil,
  Plus,
  SearchX,
  Sofa,
  Sun,
  Trash2,
  UserRound,
  Wifi,
  Zap,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import SearchInput from '../components/ui/SearchInput';
import Badge, { StatusBadge } from '../components/ui/Badge';
import Segmented from '../components/ui/Segmented';
import { Field, Input, Select, Textarea } from '../components/ui/Field';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { cn, npr } from '../lib/format';

const ROOM_TYPES = ['single', '1BHK', '2BHK', '3BHK', 'studio', 'shop', 'office'];

const FACILITIES = [
  { key: 'parking', label: 'Parking', icon: Car },
  { key: 'water-tank', label: 'Water tank', icon: Droplets },
  { key: 'balcony', label: 'Balcony', icon: Sun },
  { key: 'solar', label: 'Solar', icon: Sun },
  { key: 'lift', label: 'Lift', icon: Layers },
  { key: '3-phase', label: '3-phase', icon: Zap },
  { key: 'wifi', label: 'WiFi', icon: Wifi },
  { key: 'furnished', label: 'Furnished', icon: Sofa },
  { key: 'attached-bath', label: 'Attached bath', icon: Bath },
];

const EMPTY = {
  property: '',
  roomNumber: '',
  floor: 0,
  type: '1BHK',
  rentAmount: '',
  deposit: '',
  status: 'vacant',
  facilities: [],
  notes: '',
};

export default function Rooms() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const propertyFilter = params.get('property') || '';
  const [rooms, setRooms] = useState([]);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [removing, setRemoving] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [roomRes, propRes] = await Promise.all([api.get('/rooms'), api.get('/properties')]);
      setRooms(roomRes.data);
      setProperties(propRes.data);
    } catch (err) {
      toast.error('Could not load rooms', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      if (propertyFilter && String(r.property?._id || r.property) !== propertyFilter) return false;
      if (status !== 'all' && r.status !== status) return false;
      if (!q) return true;
      return (
        r.roomNumber.toLowerCase().includes(q) ||
        (r.propertyName || '').toLowerCase().includes(q) ||
        (r.tenant?.name || '').toLowerCase().includes(q)
      );
    });
  }, [rooms, propertyFilter, status, search]);

  const counts = useMemo(
    () => ({
      all: rooms.length,
      vacant: rooms.filter((r) => r.status === 'vacant').length,
      occupied: rooms.filter((r) => r.status === 'occupied').length,
      maintenance: rooms.filter((r) => r.status === 'maintenance').length,
      reserved: rooms.filter((r) => r.status === 'reserved').length,
    }),
    [rooms]
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY, property: propertyFilter || properties[0]?._id || '' });
    setModalOpen(true);
  };

  const openEdit = (room) => {
    setEditing(room);
    setForm({
      property: room.property?._id || room.property || '',
      roomNumber: room.roomNumber,
      floor: room.floor ?? 0,
      type: room.type,
      rentAmount: room.rentAmount,
      deposit: room.deposit ?? 0,
      status: room.status,
      facilities: room.facilities || [],
      notes: room.notes || '',
    });
    setModalOpen(true);
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const toggleFacility = (key) =>
    setForm((f) => ({
      ...f,
      facilities: f.facilities.includes(key) ? f.facilities.filter((x) => x !== key) : [...f.facilities, key],
    }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        floor: Number(form.floor) || 0,
        rentAmount: Number(form.rentAmount),
        deposit: Number(form.deposit) || 0,
      };
      if (editing) {
        await api.put(`/rooms/${editing._id}`, payload);
        toast.success('Room updated', `Room ${form.roomNumber} saved.`);
      } else {
        await api.post('/rooms', payload);
        toast.success('Room added', `Room ${form.roomNumber} is now available.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error('Could not save room', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setRemoving(true);
    try {
      await api.delete(`/rooms/${deleting._id}`);
      toast.success('Room deleted', `Room ${deleting.roomNumber} removed.`);
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error('Could not delete room', getErrorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  const propertyName = (room) => room.propertyName || room.property?.name || '';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Units"
        title="Rooms"
        subtitle="Every rentable unit, who lives in it, and what it earns per month."
        icon={DoorOpen}
        action={
          <>
            <SearchInput value={search} onChange={setSearch} placeholder="Search rooms or tenants…" />
            <Button icon={Plus} onClick={openCreate} disabled={properties.length === 0}>
              Add room
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'All', count: counts.all },
            { value: 'vacant', label: 'Vacant', count: counts.vacant },
            { value: 'occupied', label: 'Occupied', count: counts.occupied },
            { value: 'maintenance', label: 'Maintenance', count: counts.maintenance },
            { value: 'reserved', label: 'Reserved', count: counts.reserved },
          ]}
        />
        <div className="flex items-center gap-2">
          <Building2 size={15} className="text-slate-400" />
          <Select
            value={propertyFilter}
            onChange={(e) => {
              const value = e.target.value;
              if (value) setParams({ property: value });
              else setParams({});
            }}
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

      {properties.length === 0 && !loading ? (
        <Card>
          <EmptyState
            icon={Building2}
            title="Add a property first"
            description="Rooms belong to a building. Create a property, then come back to add its units."
            action={
              <Button icon={Plus} onClick={() => navigate('/properties')}>
                Go to properties
              </Button>
            }
          />
        </Card>
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={search || status !== 'all' || propertyFilter ? SearchX : DoorOpen}
            title="No rooms found"
            description="Adjust the filters, or add a new room to this building."
            action={
              search || status !== 'all' || propertyFilter ? (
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
              ) : (
                <Button icon={Plus} onClick={openCreate}>
                  Add room
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((room) => (
            <Card key={room._id} hover className="group relative overflow-hidden p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      'flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-md',
                      room.status === 'occupied'
                        ? 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/25'
                        :                       room.status === 'maintenance'
                        ? 'bg-gradient-to-br from-amber-500 to-orange-600 shadow-amber-500/25'
                        : room.status === 'reserved'
                          ? 'bg-gradient-to-br from-sky-500 to-cyan-600 shadow-sky-500/25'
                          : 'bg-gradient-to-br from-slate-500 to-slate-700 shadow-slate-500/20'
                    )}
                  >
                    <DoorOpen size={19} />
                  </span>
                  <div>
                    <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">Room {room.roomNumber}</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {propertyName(room)} · Floor {room.floor}
                    </p>
                    {room.roomCode ? <p className="font-mono text-[10px] text-slate-400">{room.roomCode}</p> : null}
                  </div>
                </div>
                <StatusBadge status={room.status} />
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Monthly rent</p>
                  <p className="text-lg font-bold text-slate-900 dark:text-white">{npr(room.rentAmount)}</p>
                </div>
                <Badge tone="brand">{room.type}</Badge>
              </div>

              <div className="mt-3 flex min-h-[38px] items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                {room.tenant ? (
                  <>
                    <UserRound size={14} className="text-emerald-500" />
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold text-slate-800 dark:text-slate-100">
                        {room.tenant.name}
                      </p>
                      <p className="text-[10px] text-slate-400">{room.tenant.phone}</p>
                    </div>
                  </>
                ) : (
                  <p className="text-[11px] italic text-slate-400">
                    {room.status === 'maintenance' ? 'Under maintenance — not billable' : 'Vacant — ready to rent'}
                  </p>
                )}
              </div>

              {room.facilities?.length ? (
                <div className="mt-3 flex flex-wrap gap-1">
                  {room.facilities.slice(0, 4).map((f) => (
                    <span
                      key={f}
                      className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-medium capitalize text-slate-500 ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700"
                    >
                      {f.replace('-', ' ')}
                    </span>
                  ))}
                  {room.facilities.length > 4 ? (
                    <span className="rounded-md px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                      +{room.facilities.length - 4}
                    </span>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-3 flex justify-end gap-1 border-t border-slate-100 pt-2.5 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 dark:border-slate-800">
                <Button variant="ghost" size="xs" icon={Pencil} onClick={() => openEdit(room)}>
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  icon={Trash2}
                  className="text-rose-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                  onClick={() => setDeleting(room)}
                >
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit room ${editing.roomNumber}` : 'Add a room'}
        subtitle="Rent and deposit can be changed any time; tenants keep their own agreed rent."
        icon={DoorOpen}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="room-form" loading={saving} icon={editing ? null : Plus}>
              {editing ? 'Save changes' : 'Add room'}
            </Button>
          </>
        }
      >
        <form id="room-form" onSubmit={save} className="space-y-4">
          <Field label="Property" required htmlFor="room-property">
            <Select id="room-property" value={form.property} onChange={set('property')} required>
              <option value="">Select a property</option>
              {properties.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} — {p.city}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Room number" required htmlFor="room-number">
              <Input id="room-number" value={form.roomNumber} onChange={set('roomNumber')} placeholder="101" required />
            </Field>
            <Field label="Floor" htmlFor="room-floor">
              <Input id="room-floor" type="number" min="0" value={form.floor} onChange={set('floor')} />
            </Field>
            <Field label="Type" htmlFor="room-type">
              <Select id="room-type" value={form.type} onChange={set('type')}>
                {ROOM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Monthly rent (Rs)" required htmlFor="room-rent">
              <Input
                id="room-rent"
                type="number"
                min="0"
                value={form.rentAmount}
                onChange={set('rentAmount')}
                placeholder="18000"
                required
              />
            </Field>
            <Field label="Deposit (Rs)" htmlFor="room-deposit">
              <Input id="room-deposit" type="number" min="0" value={form.deposit} onChange={set('deposit')} />
            </Field>
            <Field label="Status" htmlFor="room-status">
              <Select id="room-status" value={form.status} onChange={set('status')}>
                <option value="vacant">Vacant</option>
                <option value="occupied">Occupied</option>
                <option value="maintenance">Maintenance</option>
                <option value="reserved">Reserved</option>
              </Select>
            </Field>
          </div>
          <Field label="Facilities">
            <div className="flex flex-wrap gap-1.5">
              {FACILITIES.map((f) => {
                const active = form.facilities.includes(f.key);
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => toggleFacility(f.key)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition',
                      active
                        ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-600/40 dark:bg-brand-500/10 dark:text-brand-300'
                        : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                    )}
                  >
                    <f.icon size={12} /> {f.label}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="Notes" htmlFor="room-notes">
            <Textarea id="room-notes" rows={2} value={form.notes} onChange={set('notes')} placeholder="Optional notes" />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={removing}
        title={`Delete room ${deleting?.roomNumber || ''}?`}
        message="Rooms with an active tenant cannot be deleted. Mark the tenant as left first."
        confirmLabel="Delete room"
      />
    </div>
  );
}
