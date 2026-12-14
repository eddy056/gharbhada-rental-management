import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  Database,
  Download,
  Droplets,
  FileJson,
  HardDriveDownload,
  Plus,
  RefreshCw,
  Save,
  ServerCog,
  Settings2,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card, { CardHeader } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Badge from '../components/ui/Badge';
import Segmented from '../components/ui/Segmented';
import Avatar from '../components/ui/Avatar';
import { Field, Input, Select } from '../components/ui/Field';
import { PageSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { cn, downloadBlob, timeAgo } from '../lib/format';
import { formatBsShort } from '../lib/bs';

const TABS = [
  { value: 'general', label: 'Organisation' },
  { value: 'billing', label: 'Billing rules' },
  { value: 'team', label: 'Team' },
  { value: 'system', label: 'System health' },
  { value: 'backup', label: 'Backup' },
];

export default function Settings() {
  const [tab, setTab] = useState('general');
  const [settings, setSettings] = useState(null);
  const [users, setUsers] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [staffOpen, setStaffOpen] = useState(false);
  const [staff, setStaff] = useState({ name: '', email: '', password: '', phone: '', role: 'manager' });
  const [creating, setCreating] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [selfTest, setSelfTest] = useState(null);
  const [testing, setTesting] = useState(false);
  const { user } = useAuth();
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/settings');
      setSettings(data.settings);
      setUsers(data.users);
      const healthRes = await api.get('/settings/health');
      setHealth(healthRes.data);
    } catch (err) {
      toast.error('Could not load settings', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setSettings((s) => ({ ...s, [key]: value }));
  };

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api.put('/settings', settings);
      setSettings(data);
      toast.success('Settings saved', 'Billing rules take effect for future bills only.');
    } catch (err) {
      toast.error('Could not save settings', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const addStaff = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const { data } = await api.post('/auth/users', staff);
      setUsers((u) => [...u, data]);
      setStaffOpen(false);
      setStaff({ name: '', email: '', password: '', phone: '', role: 'manager' });
      toast.success('Team member added', `${data.name} can now sign in.`);
    } catch (err) {
      toast.error('Could not add user', getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const download = async (type) => {
    setDownloading(type);
    try {
      const res = await api.get(`/backup/${type === 'json' ? 'json' : `csv/${type}`}`, { responseType: 'blob' });
      const ext = type === 'json' ? 'json' : 'csv';
      downloadBlob(res.data, `gharbhada-${type}-${Date.now()}.${ext}`, type === 'json' ? 'application/json' : 'text/csv;charset=utf-8');
      toast.success('Backup downloaded', 'Save it to Google Drive or your local disk.');
      const healthRes = await api.get('/settings/health');
      setHealth(healthRes.data);
    } catch (err) {
      toast.error('Download failed', getErrorMessage(err));
    } finally {
      setDownloading('');
    }
  };

  const runSelfTest = async () => {
    setTesting(true);
    try {
      const { data } = await api.get('/settings/self-test');
      setSelfTest(data);
      if (data.failed === 0) toast.success('Self-test passed', `${data.passed}/${data.total} checks green.`);
      else toast.error('Self-test found issues', `${data.failed} check(s) failed — see details.`);
    } catch (err) {
      toast.error('Could not run self-test', getErrorMessage(err));
    } finally {
      setTesting(false);
    }
  };

  if (loading || !settings) return <PageSkeleton />;

  const isAdmin = user?.role === 'admin';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Configuration"
        title="Settings & backup"
        subtitle="Organisation details, billing rules, team access, health checks and one-click exports."
        icon={Settings2}
        action={
          tab === 'general' || tab === 'billing' ? (
            <Button icon={Save} onClick={save} loading={saving} disabled={!isAdmin}>
              Save changes
            </Button>
          ) : null
        }
      />

      <Segmented value={tab} onChange={setTab} options={TABS} className="max-w-full" />

      {tab === 'general' ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Organisation profile" subtitle="Printed on receipts and shown on the public home page" icon={Building2} />
            <div className="grid gap-4 px-5 pb-5 pt-3 sm:grid-cols-2">
              <Field label="Organisation name" htmlFor="org-name" className="sm:col-span-2">
                <Input id="org-name" value={settings.orgName} onChange={set('orgName')} disabled={!isAdmin} />
              </Field>
              <Field label="Phone" htmlFor="org-phone">
                <Input id="org-phone" value={settings.orgPhone} onChange={set('orgPhone')} disabled={!isAdmin} />
              </Field>
              <Field label="Currency" htmlFor="org-currency">
                <Input id="org-currency" value={settings.currency} onChange={set('currency')} disabled={!isAdmin} />
              </Field>
              <Field label="Email" htmlFor="org-email">
                <Input id="org-email" type="email" value={settings.orgEmail || ''} onChange={set('orgEmail')} disabled={!isAdmin} placeholder="owner@example.com" />
              </Field>
              <Field label="WhatsApp number" htmlFor="org-whatsapp">
                <Input id="org-whatsapp" value={settings.whatsappNumber || ''} onChange={set('whatsappNumber')} disabled={!isAdmin} placeholder="+97798XXXXXXXX" />
              </Field>
              <Field label="Viber number" htmlFor="org-viber">
                <Input id="org-viber" value={settings.viberNumber || ''} onChange={set('viberNumber')} disabled={!isAdmin} placeholder="+97798XXXXXXXX" />
              </Field>
              <Field label="Address" htmlFor="org-address" className="sm:col-span-2">
                <Input id="org-address" value={settings.orgAddress} onChange={set('orgAddress')} disabled={!isAdmin} />
              </Field>
              <Field label="Public tagline" htmlFor="org-tagline" className="sm:col-span-2" hint="Shown under the brand name on the public home page.">
                <Input id="org-tagline" value={settings.siteTagline || ''} onChange={set('siteTagline')} disabled={!isAdmin} />
              </Field>
            </div>
          </Card>
          <Card>
            <CardHeader title="Your profile" subtitle="Signed-in administrator" icon={ShieldCheck} />
            <div className="flex items-center gap-3 px-5 pt-3">
              <Avatar name={user?.name} size="md" />
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-slate-900 dark:text-white">{user?.name}</p>
                <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                <Badge tone="brand" className="mt-1 capitalize">{user?.role}</Badge>
              </div>
            </div>
            <div className="px-5 pb-5 pt-4 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Accounts are created by an administrator. Passwords are hashed with bcrypt and never stored in plain text.
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'billing' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Water charges" subtitle="Billed separately from rent, never compounded" icon={Droplets} />
            <div className="space-y-4 px-5 pb-5 pt-3">
              <Field label="Default monthly water charge (NPR)" htmlFor="water-default">
                <Input id="water-default" type="number" min="0" value={settings.defaultWaterCharge} onChange={set('defaultWaterCharge')} disabled={!isAdmin} />
              </Field>
              <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-3 dark:border-slate-800">
                <span className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">Enable water by default for new tenants</span>
                <input
                  type="checkbox"
                  checked={settings.waterEnabledByDefault}
                  onChange={set('waterEnabledByDefault')}
                  disabled={!isAdmin}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
              </label>
              <Field label="Default rent due day (BS 1–32)" htmlFor="due-default" hint="Clamped to the last valid day when a month is shorter.">
                <Input id="due-default" type="number" min="1" max="32" value={settings.defaultDueDay} onChange={set('defaultDueDay')} disabled={!isAdmin} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Rent increment engine" subtitle="Compounding increase after each cycle" icon={TrendingUp} />
            <div className="space-y-4 px-5 pb-5 pt-3">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Increase percentage" htmlFor="inc-percent">
                  <Input id="inc-percent" type="number" min="0" max="100" value={settings.rentIncrementPercent} onChange={set('rentIncrementPercent')} disabled={!isAdmin} />
                </Field>
                <Field label="Cycle length (months)" htmlFor="inc-cycle">
                  <Input id="inc-cycle" type="number" min="1" max="60" value={settings.incrementCycleMonths} onChange={set('incrementCycleMonths')} disabled={!isAdmin} />
                </Field>
              </div>
              <div className="rounded-xl bg-brand-50/60 p-3 text-[11px] leading-relaxed text-brand-800 dark:bg-brand-500/10 dark:text-brand-300">
                Example: NPR 15,000 with {settings.rentIncrementPercent}% every {settings.incrementCycleMonths} months becomes{' '}
                <strong>
                  NPR {Math.round(15000 * (1 + Number(settings.rentIncrementPercent) / 100)).toLocaleString('en-IN')}
                </strong>{' '}
                after the first cycle, then NPR{' '}
                {Math.round(15000 * Math.pow(1 + Number(settings.rentIncrementPercent) / 100, 2)).toLocaleString('en-IN')} after two.
                Existing bills never change.
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Grace period (days)" htmlFor="grace">
                  <Input id="grace" type="number" min="0" max="60" value={settings.gracePeriodDays} onChange={set('gracePeriodDays')} disabled={!isAdmin} />
                </Field>
                <Field label="Remind before due (days)" htmlFor="remind">
                  <Input id="remind" type="number" min="0" max="30" value={settings.reminderDaysBefore} onChange={set('reminderDaysBefore')} disabled={!isAdmin} />
                </Field>
              </div>
              <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-3 dark:border-slate-800">
                <span className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">
                  Auto-generate the current month on server start / daily
                </span>
                <input
                  type="checkbox"
                  checked={settings.autoGenerate}
                  onChange={set('autoGenerate')}
                  disabled={!isAdmin}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
              </label>
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'team' ? (
        <Card>
          <CardHeader
            title="Team access"
            subtitle="Managers can record payments; only admins change settings and export backups"
            icon={Users}
            action={
              <Button size="sm" icon={UserPlus} onClick={() => setStaffOpen(true)} disabled={!isAdmin}>
                Add user
              </Button>
            }
          />
          <div className="divide-y divide-slate-100 px-5 pb-3 dark:divide-slate-800">
            {users.map((u) => (
              <div key={u.id} className="flex items-center gap-3 py-3">
                <Avatar name={u.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">{u.name}</p>
                  <p className="truncate text-[11px] text-slate-500">{u.email}</p>
                </div>
                <Badge tone={u.role === 'admin' ? 'brand' : 'neutral'} className="capitalize">{u.role}</Badge>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {tab === 'system' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="System health"
              subtitle="Live database, engine and transaction status"
              icon={ServerCog}
              action={
                <Button
                  size="xs"
                  variant="secondary"
                  icon={RefreshCw}
                  onClick={async () => {
                    const { data } = await api.get('/settings/health');
                    setHealth(data);
                  }}
                >
                  Refresh
                </Button>
              }
            />
            {health ? (
              <div className="space-y-3 px-5 pb-5 pt-3">
                <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-3 dark:border-slate-800">
                  <span className="flex items-center gap-2 text-[12px] font-semibold text-slate-700 dark:text-slate-200">
                    <Activity size={14} /> Overall status
                  </span>
                  <Badge tone={health.status === 'healthy' ? 'paid' : 'overdue'} dot>
                    {health.status}
                  </Badge>
                </div>
                {[
                  { label: 'Database', value: health.database, icon: Database },
                  { label: 'MongoDB transactions', value: health.transactions ? 'Supported' : 'Standalone fallback', icon: ShieldCheck },
                  { label: 'Node.js', value: health.node, icon: ServerCog },
                  { label: 'BS engine', value: `${health.bsEngine.minYear}–${health.bsEngine.maxYear} offline`, icon: CheckCircle2 },
                  { label: 'Uptime', value: `${Math.floor(health.uptimeSeconds / 60)} min`, icon: Activity },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between text-[12px]">
                    <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <row.icon size={13} /> {row.label}
                    </span>
                    <span className="font-semibold capitalize text-slate-800 dark:text-slate-100">{row.value}</span>
                  </div>
                ))}
                {health.lastActivity ? (
                  <div className="rounded-xl bg-slate-50 p-3 text-[11px] dark:bg-slate-800/50">
                    <p className="font-semibold text-slate-700 dark:text-slate-200">Last activity</p>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                      {health.lastActivity.operation} · {formatBsShort(health.lastActivity.dateBs)} ·{' '}
                      {timeAgo(health.lastActivity.at)}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="px-5 pb-5 text-xs text-slate-400">Health information unavailable.</p>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Test suite"
              subtitle="Live engine, ledger and data-integrity checks"
              icon={ShieldCheck}
              action={
                <Button size="xs" variant="secondary" icon={RefreshCw} onClick={runSelfTest} loading={testing}>
                  Run self-test
                </Button>
              }
            />
            <div className="space-y-2 px-5 pb-5 pt-3">
              {!selfTest ? (
                <p className="rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                  Runs BS ⇄ AD round trips, month-length validation, duplicate-bill detection, overpayment and void-audit
                  checks against the live database. Results are recorded in the automation log.
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[12px] dark:bg-slate-800/50">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">Result</span>
                    <Badge tone={selfTest.failed === 0 ? 'paid' : 'overdue'} dot>
                      {selfTest.passed}/{selfTest.total} passed
                    </Badge>
                  </div>
                  {selfTest.checks.map((check) => (
                    <div key={check.name} className="flex items-start gap-2 text-[11px]">
                      <CheckCircle2
                        size={13}
                        className={cn('mt-0.5 shrink-0', check.ok ? 'text-emerald-500' : 'text-rose-500')}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-700 dark:text-slate-200">{check.name}</p>
                        <p className="text-slate-400">{check.detail}</p>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Record counts" subtitle="What lives in your database right now" icon={Database} />
            <div className="grid grid-cols-2 gap-3 px-5 pb-5 pt-3">
              {health
                ? Object.entries(health.counts).map(([key, value]) => (
                    <div key={key} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{key}</p>
                      <p className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">{value}</p>
                    </div>
                  ))
                : null}
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'backup' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader title="Download your data" subtitle="Keep an offline copy in Google Drive or on your disk" icon={HardDriveDownload} />
            <div className="space-y-2 px-5 pb-5 pt-3">
              <button
                type="button"
                onClick={() => download('json')}
                disabled={downloading === 'json'}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition hover:border-brand-300 hover:bg-brand-50/40 disabled:opacity-60 dark:border-slate-800 dark:hover:border-brand-700 dark:hover:bg-brand-500/5"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
                  <FileJson size={18} />
                </span>
                <span className="flex-1">
                  <span className="block text-[13px] font-semibold text-slate-800 dark:text-slate-100">Full JSON backup</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Every collection — tenants, bills, payments, history, logs, documents.
                  </span>
                </span>
                <Download size={16} className="text-slate-400" />
              </button>
              {[
                { type: 'tenants', title: 'Tenants CSV', desc: 'Profiles, rents, water and lease dates.' },
                { type: 'ledgers', title: 'Rent ledger CSV', desc: 'All BS monthly bills with balances.' },
                { type: 'payments', title: 'Payments CSV', desc: 'Receipts, methods and allocated months.' },
                { type: 'rent-history', title: 'Rent history CSV', desc: 'Every compounding increment.' },
              ].map((row) => (
                <button
                  key={row.type}
                  type="button"
                  onClick={() => download(row.type)}
                  disabled={downloading === row.type}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition hover:border-brand-300 hover:bg-brand-50/40 disabled:opacity-60 dark:border-slate-800 dark:hover:border-brand-700 dark:hover:bg-brand-500/5"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <Wallet size={18} />
                  </span>
                  <span className="flex-1">
                    <span className="block text-[13px] font-semibold text-slate-800 dark:text-slate-100">{row.title}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{row.desc}</span>
                  </span>
                  <Download size={16} className="text-slate-400" />
                </button>
              ))}
            </div>
          </Card>
          <p className="flex items-start gap-2 rounded-xl border border-slate-200/70 bg-white/60 p-3 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
            <ShieldCheck size={13} className="mt-0.5 shrink-0 text-emerald-500" />
            Backups are generated live from the database and downloaded straight to your device. Each export is recorded in
            the automation log. Restore by importing the JSON with <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">mongoimport</code>.
          </p>
        </div>
      ) : null}

      <Modal
        open={staffOpen}
        onClose={() => setStaffOpen(false)}
        title="Add a team member"
        subtitle="Managers can collect rent; only admins change settings"
        icon={UserPlus}
        footer={
          <>
            <Button variant="secondary" onClick={() => setStaffOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button type="submit" form="staff-form" loading={creating} icon={Plus}>
              Add user
            </Button>
          </>
        }
      >
        <form id="staff-form" onSubmit={addStaff} className="space-y-4">
          <Field label="Full name" required htmlFor="staff-name">
            <Input id="staff-name" value={staff.name} onChange={(e) => setStaff((s) => ({ ...s, name: e.target.value }))} required />
          </Field>
          <Field label="Email" required htmlFor="staff-email">
            <Input id="staff-email" type="email" value={staff.email} onChange={(e) => setStaff((s) => ({ ...s, email: e.target.value }))} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Temporary password" required htmlFor="staff-password" hint="At least 6 characters.">
              <Input id="staff-password" type="text" value={staff.password} onChange={(e) => setStaff((s) => ({ ...s, password: e.target.value }))} required />
            </Field>
            <Field label="Role" htmlFor="staff-role">
              <Select id="staff-role" value={staff.role} onChange={(e) => setStaff((s) => ({ ...s, role: e.target.value }))}>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
              </Select>
            </Field>
          </div>
          <Field label="Phone" htmlFor="staff-phone">
            <Input id="staff-phone" value={staff.phone} onChange={(e) => setStaff((s) => ({ ...s, phone: e.target.value }))} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
