import {
  adToBs,
  adToBsObject,
  bsToAd,
  formatBsDate,
  getBsMonthLength,
  getCurrentBsDate,
  getValidDueDateBs,
  addBsMonths,
  parseBsDate,
  BS_MONTH_NAMES_EN,
  BS_MONTH_NAMES_NP,
} from '@shared/bsDateEngine.js';

export {
  adToBs,
  bsToAd,
  formatBsDate,
  getBsMonthLength,
  getCurrentBsDate,
  getValidDueDateBs,
  addBsMonths,
  parseBsDate,
  BS_MONTH_NAMES_EN,
  BS_MONTH_NAMES_NP,
};

export const BS_MONTHS_SHORT = ['Bai', 'Jes', 'Ash', 'Shr', 'Bha', 'Ash', 'Kar', 'Man', 'Pou', 'Mag', 'Fal', 'Cha'];

export function todayBs() {
  return getCurrentBsDate();
}

export function periodOf(bsStr) {
  return String(bsStr || '').slice(0, 7);
}

export function currentPeriod() {
  return periodOf(todayBs());
}

/** The last BS month that has fully ended — the newest billable month. */
export function lastCompletedPeriod() {
  return shiftPeriod(currentPeriod(), -1);
}

export function shiftPeriod(period, months) {
  if (!period) return period;
  const [y, m] = String(period).split('-').map(Number);
  const total = (y - 2000) * 12 + (m - 1) + months;
  const year = 2000 + Math.floor(total / 12);
  const month = (((total % 12) + 12) % 12) + 1;
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function periodLabel(period, lang = 'en') {
  const empty = { en: '', np: '' };
  if (!period) return empty;
  const [y, m] = String(period).split('-').map(Number);
  if (!y || !m || !BS_MONTH_NAMES_EN[m - 1]) return empty;
  return {
    en: `${BS_MONTH_NAMES_EN[m - 1]} ${y}`,
    np: `${BS_MONTH_NAMES_NP[m - 1]} ${y}`,
  };
}

export function dueDateForPeriod(period, preferredDay = 5) {
  const [y, m] = String(period).split('-').map(Number);
  return getValidDueDateBs(y, m, preferredDay);
}

export function formatBsShort(bsStr) {
  if (!bsStr) return '—';
  try {
    return formatBsDate(bsStr, 'DD MMMM YYYY');
  } catch {
    return String(bsStr);
  }
}

export function formatBsLong(bsStr) {
  if (!bsStr) return '—';
  try {
    return formatBsDate(bsStr, 'DD MMMM YYYY');
  } catch {
    return String(bsStr);
  }
}

export function bsWeekday(bsStr) {
  if (!bsStr) return '';
  try {
    const ad = bsToAd(bsStr);
    return ad.toLocaleDateString('en-GB', { weekday: 'long' });
  } catch {
    return '';
  }
}

export function bsToIso(bsStr) {
  if (!bsStr) return '';
  try {
    const ad = bsToAd(bsStr);
    const y = ad.getFullYear();
    const m = String(ad.getMonth() + 1).padStart(2, '0');
    const d = String(ad.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  } catch {
    return '';
  }
}

export function adDateToBs(date) {
  if (!date) return '';
  try {
    const d = new Date(date);
    const obj = adToBsObject(d);
    return `${obj.year}-${String(obj.month).padStart(2, '0')}-${String(obj.day).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

export function bsDaysFromToday(bsStr) {
  if (!bsStr) return null;
  try {
    const target = bsToAd(bsStr);
    const now = new Date();
    const a = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
    const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((a - b) / 86400000);
  } catch {
    return null;
  }
}

export function bsYearRange(centerYear, span = 3) {
  const years = [];
  for (let y = centerYear - span; y <= centerYear + span; y++) {
    if (y >= 2000 && y <= 2100) years.push(y);
  }
  return years;
}

export function relativeBsLabel(bsStr) {
  const days = bsDaysFromToday(bsStr);
  if (days === null) return '';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (days > 0) return `in ${days} day${days > 1 ? 's' : ''}`;
  return `${Math.abs(days)} day${Math.abs(days) > 1 ? 's' : ''} ago`;
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
