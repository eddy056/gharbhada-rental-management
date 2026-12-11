import {
  adToBsObject,
  bsToAd,
  formatBsDate,
  getBsMonthLength,
  getCurrentBsDate,
  parseBsDate,
  BS_MONTH_NAMES_EN,
  BS_MONTH_NAMES_NP,
  addBsMonths,
} from '../../../shared/bsDateEngine.js';

/** Convert a BS date string to a UTC-midnight Date (safe for Mongo storage & comparisons). */
export function bsToUtcDate(bsStr) {
  const ad = bsToAd(bsStr);
  return new Date(Date.UTC(ad.getFullYear(), ad.getMonth(), ad.getDate()));
}

/** UTC midnight for "today" so overdue math ignores server timezone drift. */
export function todayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function todayBs() {
  return getCurrentBsDate();
}

/** "2082-08-14" -> "2082-08" */
export function periodOf(bsStr) {
  return String(bsStr).slice(0, 7);
}

export function currentPeriod() {
  return periodOf(todayBs());
}

export function shiftPeriod(period, months) {
  const [y, m] = String(period).split('-').map(Number);
  const total = (y - 2000) * 12 + (m - 1) + months;
  const year = 2000 + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12 + 1;
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function periodLabel(period) {
  const [year, month] = String(period).split('-').map(Number);
  const idx = month - 1;
  return {
    en: `${BS_MONTH_NAMES_EN[idx]} ${year}`,
    np: `${BS_MONTH_NAMES_NP[idx]} ${year}`,
  };
}

/** The full BS due date for a billing period, clamping the preferred day. */
export function dueDateForPeriod(period, preferredDay) {
  const [year, month] = String(period).split('-').map(Number);
  const maxDay = getBsMonthLength(year, month);
  const day = Math.max(1, Math.min(Number(preferredDay) || 1, maxDay));
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Due date plus a flag telling the UI the chosen day had to be clamped. */
export function dueDateInfo(period, preferredDay) {
  const [year, month] = String(period).split('-').map(Number);
  const maxDay = getBsMonthLength(year, month);
  const wanted = Math.max(1, Number(preferredDay) || 1);
  const day = Math.min(wanted, maxDay);
  const bs = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { bs, ad: bsToUtcDate(bs), adjusted: wanted > maxDay, monthLength: maxDay };
}

export function shiftBsDate(bsStr, months) {
  return addBsMonths(bsStr, months);
}

export function formatBs(bsStr, format = 'DD MMMM YYYY') {
  return formatBsDate(bsStr, format.replace('MMM', 'MMMM'));
}

export function startOfPeriodAd(period) {
  return bsToUtcDate(`${period}-01`);
}

export function endOfPeriodAd(period) {
  const [year, month] = String(period).split('-').map(Number);
  return bsToUtcDate(`${year}-${String(month).padStart(2, '0')}-${getBsMonthLength(year, month)}`);
}

export function daysBetween(a, b) {
  const MS = 86400000;
  return Math.round((a.getTime() - b.getTime()) / MS);
}

export function parsePeriod(period) {
  const m = String(period || '').match(/^(\d{4})-(\d{1,2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  if (year < 2000 || year > 2100) return null;
  return { year, month };
}

export function isValidBsString(bsStr) {
  try {
    const p = parseBsDate(bsStr);
    return (
      p.year >= 2000 &&
      p.year <= 2100 &&
      p.month >= 1 &&
      p.month <= 12 &&
      p.day >= 1 &&
      p.day <= getBsMonthLength(p.year, p.month)
    );
  } catch {
    return false;
  }
}

export function adDateToBsDisplay(date) {
  if (!date) return '';
  return adToBsObject(new Date(date));
}

export { addBsMonths };
