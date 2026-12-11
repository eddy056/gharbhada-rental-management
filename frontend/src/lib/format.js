export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

/** NPR 15,000 — the currency format used across the system. */
export function npr(value, { decimals = 0 } = {}) {
  const num = Number(value || 0);
  return `NPR ${num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function compactNpr(value) {
  const num = Number(value || 0);
  if (Math.abs(num) >= 10000000) return `NPR ${(num / 10000000).toFixed(2)} Cr`;
  if (Math.abs(num) >= 100000) return `NPR ${(num / 100000).toFixed(2)} L`;
  if (Math.abs(num) >= 1000) return `NPR ${(num / 1000).toFixed(1)}k`;
  return `NPR ${num}`;
}

export function initials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function timeAgo(dateInput) {
  const date = new Date(dateInput);
  const diff = Date.now() - date.getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const METHOD_LABELS = {
  cash: 'Cash',
  bank: 'Bank transfer',
  digital: 'Digital wallet',
  other: 'Other',
};

export const METHOD_COLORS = {
  cash: 'emerald',
  bank: 'sky',
  digital: 'violet',
  other: 'neutral',
};

export const STATUS_LABELS = {
  paid: 'Paid',
  unpaid: 'Unpaid',
  partial: 'Partial',
  overdue: 'Overdue',
  vacant: 'Vacant',
  occupied: 'Occupied',
  maintenance: 'Maintenance',
  reserved: 'Reserved',
  active: 'Active',
  inactive: 'Inactive',
  'moved-out': 'Moved out',
};

export const AVATAR_COLORS = [
  'from-indigo-500 to-violet-500',
  'from-emerald-500 to-teal-500',
  'from-rose-500 to-pink-500',
  'from-amber-500 to-orange-500',
  'from-sky-500 to-cyan-500',
  'from-fuchsia-500 to-purple-500',
];

export function avatarGradient(seed = '') {
  const sum = String(seed)
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

export function downloadBlob(content, filename, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
