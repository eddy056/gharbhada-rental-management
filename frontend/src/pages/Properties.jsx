import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  DoorOpen,
  MapPin,
  Pencil,
  Plus,
  SearchX,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import SearchInput from '../components/ui/SearchInput';
import Badge from '../components/ui/Badge';
import { Field, Input, Select, Textarea } from '../components/ui/Field';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { cn, npr } from '../lib/format';

const TYPES = [
  { value: 'apartment', label: 'Apartment' },
  { value: 'house', label: 'House' },
  { value: 'hostel', label: 'Hostel' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'land', label: 'Land' },
];

const EMPTY = {
  name: '',
  address: '',
  city: 'Kathmandu',
  type: 'apartment',
  floors: 1,
  ownerName: '',
  ownerPhone: '',
  description: '',
  amenities: '',
  imageUrl: '',
  notes: '',
};

const TYPE_TONES = { apartment: 'brand', house: 'violet', hostel: 'sky', commercial: 'neutral', land: 'neutral' };

export default function Properties() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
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
      const { data } = await api.get('/properties');
      setItems(data);
    } catch (err) {
      toast.error('Could not load properties', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (p) => p.name.toLowerCase().includes(q) || p.city.toLowerCase().includes(q) || p.address.toLowerCase().includes(q)
    );
  }, [items, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setModalOpen(true);
  };

  const openEdit = (property) => {
    setEditing(property);
    setForm({
      name: property.name || '',
      address: property.address || '',
      city: property.city || '',
      type: property.type || 'apartment',
      floors: property.floors ?? 1,
      ownerName: property.ownerName || '',
      ownerPhone: property.ownerPhone || '',
      description: property.description || '',
      amenities: (property.amenities || []).join(', '),
      imageUrl: property.imageUrl || '',
      notes: property.notes || '',
    });
    setModalOpen(true);
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        floors: Number(form.floors) || 0,
        amenities: String(form.amenities || '')
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      };
      if (editing) {
        await api.put(`/properties/${editing._id}`, payload);
        toast.success('Property updated', `${form.name} saved.`);
      } else {
        await api.post('/properties', payload);
        toast.success('Property added', `${form.name} is ready for rooms.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error('Could not save property', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setRemoving(true);
    try {
      await api.delete(`/properties/${deleting._id}`);
      toast.success('Property deleted', `${deleting.name} was removed.`);
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error('Could not delete property', getErrorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  const totals = useMemo(
    () =>
      items.reduce(
        (acc, p) => {
          acc.rooms += p.rooms;
          acc.occupied += p.occupied;
          acc.income += p.monthlyRent;
          return acc;
        },
        { rooms: 0, occupied: 0, income: 0 }
      ),
    [items]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Portfolio"
        title="Properties"
        subtitle="Every building you manage, with live occupancy and the rent it brings in."
        icon={Building2}
        action={
          <>
            <SearchInput value={search} onChange={setSearch} placeholder="Search properties…" />
            <Button icon={Plus} onClick={openCreate}>
              Add property
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Properties', value: items.length, icon: Building2, tone: 'text-brand-600 bg-brand-50 dark:bg-brand-500/10 dark:text-brand-300' },
          { label: 'Rooms managed', value: totals.rooms, icon: DoorOpen, tone: 'text-sky-600 bg-sky-50 dark:bg-sky-500/10 dark:text-sky-300' },
          { label: 'Monthly rent roll', value: npr(totals.income), icon: TrendingUp, tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-300' },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-3 p-4">
            <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', s.tone)}>
              <s.icon size={18} />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{s.label}</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white">{s.value}</p>
            </div>
          </Card>
        ))}
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={search ? SearchX : Building2}
            title={search ? 'No properties match your search' : 'No properties yet'}
            description={
              search
                ? 'Try a different name, city or address.'
                : 'Add the first building you manage, then create its rooms and move tenants in.'
            }
            action={
              search ? (
                <Button variant="secondary" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              ) : (
                <Button icon={Plus} onClick={openCreate}>
                  Add your first property
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => {
            const pct = p.rooms > 0 ? Math.round((p.occupied / p.rooms) * 100) : 0;
            return (
              <Card key={p._id} hover className="group flex flex-col overflow-hidden">
                <div className="relative h-20 overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-violet-800">
                  <div className="absolute inset-0 grid-lines opacity-30" />
                  <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10 blur-xl" />
                  <div className="relative flex h-full items-start justify-between p-4">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/20 backdrop-blur">
                      <Building2 size={17} />
                    </span>
                    <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                      <button
                        onClick={() => openEdit(p)}
                        className="rounded-lg bg-white/10 p-1.5 text-white/90 backdrop-blur transition hover:bg-white/20"
                        title="Edit property"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => setDeleting(p)}
                        className="rounded-lg bg-white/10 p-1.5 text-white/90 backdrop-blur transition hover:bg-rose-500/80"
                        title="Delete property"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-[15px] font-bold text-slate-900 dark:text-white">{p.name}</h3>
                      {p.propertyCode ? (
                        <p className="font-mono text-[10px] text-slate-400">{p.propertyCode}</p>
                      ) : null}
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <MapPin size={11} /> {p.address}, {p.city}
                      </p>
                    </div>
                    <Badge tone={TYPE_TONES[p.type] || 'brand'} className="capitalize">
                      {p.type}
                    </Badge>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-800/50">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Rooms</p>
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{p.rooms}</p>
                    </div>
                    <div className="border-x border-slate-200/70 dark:border-slate-700/70">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Tenants</p>
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{p.tenants}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Rent</p>
                      <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{npr(p.monthlyRent)}</p>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="font-medium text-slate-500 dark:text-slate-400">Occupancy</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {p.occupied}/{p.rooms} · {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500 transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                    <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <Users size={12} /> {p.ownerName || 'No owner listed'}
                    </span>
                    <div className="flex items-center gap-1">
                      <Link
                        to={`/rooms?property=${p._id}`}
                        className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        Rooms
                      </Link>
                      <Link
                        to={`/tenants?property=${p._id}`}
                        className="rounded-lg px-2 py-1 text-[11px] font-semibold text-brand-600 transition hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
                      >
                        Tenants
                      </Link>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit property' : 'Add a property'}
        subtitle={editing ? 'Update the building details below.' : 'Buildings group rooms, tenants and rent under one roof.'}
        icon={Building2}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="property-form" loading={saving} icon={editing ? null : Plus}>
              {editing ? 'Save changes' : 'Add property'}
            </Button>
          </>
        }
      >
        <form id="property-form" onSubmit={save} className="space-y-4">
          <Field label="Property name" required htmlFor="prop-name">
            <Input id="prop-name" value={form.name} onChange={set('name')} placeholder="e.g. Shanti Apartments" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Street address" required htmlFor="prop-address">
              <Input id="prop-address" value={form.address} onChange={set('address')} placeholder="Ward 6, Baluwatar" required />
            </Field>
            <Field label="City" htmlFor="prop-city">
              <Input id="prop-city" value={form.city} onChange={set('city')} placeholder="Kathmandu" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Property type" htmlFor="prop-type">
              <Select id="prop-type" value={form.type} onChange={set('type')}>
                {TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Floors" htmlFor="prop-floors">
              <Input id="prop-floors" type="number" min="0" value={form.floors} onChange={set('floors')} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Owner name" htmlFor="prop-owner">
              <Input id="prop-owner" value={form.ownerName} onChange={set('ownerName')} placeholder="Ramesh Karki" />
            </Field>
            <Field label="Owner phone" htmlFor="prop-phone">
              <Input id="prop-phone" value={form.ownerPhone} onChange={set('ownerPhone')} placeholder="98XXXXXXXX" />
            </Field>
          </div>
          <Field label="Public description" htmlFor="prop-description" hint="Shown on the public home page listing.">
            <Textarea
              id="prop-description"
              rows={2}
              value={form.description}
              onChange={set('description')}
              placeholder="Bright 2BHK with parking and 24/7 water"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amenities" htmlFor="prop-amenities" hint="Comma separated, e.g. Parking, Water tank, Lift">
              <Input
                id="prop-amenities"
                value={form.amenities}
                onChange={set('amenities')}
                placeholder="Parking, Water supply"
              />
            </Field>
            <Field label="Cover image URL" htmlFor="prop-image">
              <Input
                id="prop-image"
                value={form.imageUrl}
                onChange={set('imageUrl')}
                placeholder="https://…"
              />
            </Field>
          </div>
          <Field label="Notes" htmlFor="prop-notes" hint="Parking, water tank, caretaker details — anything useful.">
            <Textarea id="prop-notes" rows={2} value={form.notes} onChange={set('notes')} placeholder="Optional notes" />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={removing}
        title={`Delete ${deleting?.name || 'property'}?`}
        message="This permanently removes the property. You can only delete a building after its rooms and active tenants are cleared."
        confirmLabel="Delete property"
      />
    </div>
  );
}
