import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Pencil,
  Plus,
  SearchX,
  ShieldCheck,
  Trash2,
  Wallet,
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
import Segmented from '../components/ui/Segmented';
import { Field, Input, Select, Textarea } from '../components/ui/Field';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { cn } from '../lib/format';

const CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'agreement', label: 'Agreements', icon: FileText },
  { value: 'id', label: 'IDs', icon: ShieldCheck },
  { value: 'receipt', label: 'Receipts', icon: Wallet },
  { value: 'photo', label: 'Photos', icon: ImageIcon },
  { value: 'other', label: 'Other' },
];

const CATEGORY_META = {
  agreement: { icon: FileText, tone: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300' },
  id: { icon: ShieldCheck, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300' },
  receipt: { icon: Wallet, tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300' },
  photo: { icon: ImageIcon, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300' },
  other: { icon: FolderOpen, tone: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
};

const EMPTY = { title: '', category: 'agreement', property: '', tenant: '', bsYear: '', url: '', notes: '' };

export default function Documents() {
  const [documents, setDocuments] = useState([]);
  const [properties, setProperties] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('all');
  const [propertyFilter, setPropertyFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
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
      const [docRes, filterRes] = await Promise.all([api.get('/documents'), api.get('/dashboard/filter-options')]);
      setDocuments(docRes.data);
      setProperties(filterRes.data.properties);
      setTenants(filterRes.data.tenants);
    } catch (err) {
      toast.error('Could not load documents', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (category !== 'all' && d.category !== category) return false;
      if (propertyFilter !== 'all' && String(d.property?._id || d.property) !== propertyFilter) return false;
      if (yearFilter !== 'all' && d.bsYear !== yearFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        String(d.tenantName || '').toLowerCase().includes(q) ||
        String(d.propertyName || '').toLowerCase().includes(q) ||
        String(d.bsYear || '').includes(q)
      );
    });
  }, [documents, category, propertyFilter, yearFilter, search]);

  const years = useMemo(
    () => [...new Set(documents.map((d) => d.bsYear).filter(Boolean))].sort().reverse(),
    [documents]
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY, bsYear: String(new Date().getFullYear() + 57) });
    setModalOpen(true);
  };

  const openEdit = (doc) => {
    setEditing(doc);
    setForm({
      title: doc.title,
      category: doc.category,
      property: doc.property?._id || doc.property || '',
      tenant: doc.tenant?._id || doc.tenant || '',
      bsYear: doc.bsYear || '',
      url: doc.url,
      notes: doc.notes || '',
    });
    setModalOpen(true);
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, property: form.property || null, tenant: form.tenant || null };
      if (editing) {
        await api.put(`/documents/${editing._id}`, payload);
        toast.success('Document updated', form.title);
      } else {
        await api.post('/documents', payload);
        toast.success('Document linked', `${form.title} added to the library.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error('Could not save document', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setRemoving(true);
    try {
      await api.delete(`/documents/${deleting._id}`);
      toast.success('Link removed', `${deleting.title} no longer referenced.`);
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error('Could not remove link', getErrorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Free document vault"
        title="Documents"
        subtitle="Keep agreements, IDs, receipts and photos as Google Drive or Cloudinary links — $0 storage."
        icon={FolderOpen}
        action={
          <>
            <SearchInput value={search} onChange={setSearch} placeholder="Search title, tenant, year…" />
            <Button icon={Plus} onClick={openCreate}>
              Add document
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented value={category} onChange={setCategory} options={CATEGORIES} className="max-w-full" />
        <div className="flex items-center gap-2">
          <Select
            value={propertyFilter}
            onChange={(e) => setPropertyFilter(e.target.value)}
            className="h-9 py-0 text-[13px]"
            aria-label="Filter by property"
          >
            <option value="all">All properties</option>
            {properties.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="h-9 py-0 text-[13px]"
            aria-label="Filter by BS year"
          >
            <option value="all">All BS years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y} BS
              </option>
            ))}
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={search || category !== 'all' ? SearchX : FolderOpen}
            title="No documents here"
            description="Paste a Google Drive or Cloudinary link to keep property and tenant documents together."
            action={
              <Button icon={Plus} onClick={openCreate}>
                Add document
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((doc) => {
            const meta = CATEGORY_META[doc.category] || CATEGORY_META.other;
            return (
              <Card key={doc._id} hover className="group flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', meta.tone)}>
                    <meta.icon size={18} />
                  </span>
                  <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                    <button
                      onClick={() => openEdit(doc)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                      title="Edit"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => setDeleting(doc)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                      title="Remove"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <h3 className="mt-3 line-clamp-2 text-[14px] font-semibold text-slate-900 dark:text-white">{doc.title}</h3>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {doc.propertyName || '—'}
                  {doc.tenantName ? ` · ${doc.tenantName}` : ''}
                </p>
                {doc.notes ? <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">{doc.notes}</p> : null}
                <div className="mt-auto flex items-center justify-between pt-3">
                  <div className="flex items-center gap-1.5">
                    <Badge tone="neutral" className="capitalize">{doc.category}</Badge>
                    {doc.bsYear ? <Badge tone="brand">{doc.bsYear} BS</Badge> : null}
                  </div>
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-brand-50 hover:text-brand-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-brand-500/10 dark:hover:text-brand-300"
                  >
                    Open <ExternalLink size={11} />
                  </a>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit document link' : 'Add a document link'}
        subtitle="Files stay in your free Drive or Cloudinary account; only the link is stored here."
        icon={FolderOpen}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="document-form" loading={saving} icon={editing ? null : Plus}>
              {editing ? 'Save changes' : 'Add document'}
            </Button>
          </>
        }
      >
        <form id="document-form" onSubmit={save} className="space-y-4">
          <Field label="Document title" required htmlFor="doc-title">
            <Input id="doc-title" value={form.title} onChange={set('title')} placeholder="Rental agreement — Anish Thapa" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="doc-category">
              <Select id="doc-category" value={form.category} onChange={set('category')}>
                <option value="agreement">Rental agreement</option>
                <option value="id">Citizenship / ID</option>
                <option value="receipt">Payment receipt</option>
                <option value="photo">Photo</option>
                <option value="other">Other</option>
              </Select>
            </Field>
            <Field label="BS year" htmlFor="doc-year" hint="Groups the vault by BS year.">
              <Input id="doc-year" value={form.bsYear} onChange={set('bsYear')} placeholder="2082" />
            </Field>
            <Field label="Property" htmlFor="doc-property">
              <Select id="doc-property" value={form.property} onChange={set('property')}>
                <option value="">No property</option>
                {properties.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tenant" htmlFor="doc-tenant">
              <Select id="doc-tenant" value={form.tenant} onChange={set('tenant')}>
                <option value="">No tenant</option>
                {tenants.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name} ({t.tenantCode})
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Google Drive / Cloudinary link" required htmlFor="doc-url">
            <Input id="doc-url" type="url" value={form.url} onChange={set('url')} placeholder="https://drive.google.com/…" required />
          </Field>
          <Field label="Notes" htmlFor="doc-notes">
            <Textarea id="doc-notes" rows={2} value={form.notes} onChange={set('notes')} placeholder="Optional notes" />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={removing}
        title="Remove document link?"
        message="This only removes the link from GharBhada. The file stays safe in your Drive / Cloudinary account."
        confirmLabel="Remove link"
      />
    </div>
  );
}
