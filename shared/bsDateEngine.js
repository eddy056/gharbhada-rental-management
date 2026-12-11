// shared/bsDateEngine.js
// Self-contained Bikram Sambat (BS) <-> Gregorian (AD) conversion module.
// Covers BS 2000-2100 using an exact embedded month-length lookup table.

export const MIN_BS_YEAR = 2000;
export const MAX_BS_YEAR = 2100;
export const MONTHS_PER_YEAR = 12;

export const BS_MONTH_NAMES_EN = [
  'Baisakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra',
];

export const BS_MONTH_NAMES_NP = [
  'बैशाख', 'जेठ', 'असार', 'श्रावण', 'भदौ', 'आश्विन',
  'कार्तिक', 'मंसिर', 'पुष', 'माघ', 'फाल्गुन', 'चैत्र',
];

const BS_MONTH_LENGTHS = [
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 29, 31],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 31, 32, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [30, 32, 31, 32, 31, 31, 29, 30, 30, 29, 29, 31],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 31, 32, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [31, 31, 31, 32, 31, 31, 29, 30, 29, 30, 29, 31],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 29, 31],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 30, 30, 30, 30, 30],
  [30, 31, 32, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30],
  [30, 31, 32, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  [31, 31, 32, 31, 31, 31, 30, 29, 30, 30, 30, 30],
  [30, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  [31, 32, 31, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  [31, 31, 32, 31, 31, 31, 29, 30, 29, 30, 29, 31],
  [31, 31, 32, 31, 31, 31, 30, 29, 29, 30, 30, 30],
  [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
];

const MS_PER_DAY = 86400000;

function dayNumber(year, month, day) {
  const t = new Date(0);
  t.setUTCFullYear(year, month, day);
  return Math.round(t.getTime() / MS_PER_DAY);
}

const REFERENCE_AD_DAY = dayNumber(1943, 3, 14);

const YEAR_START = (() => {
  const starts = [0];
  let total = 0;
  for (const months of BS_MONTH_LENGTHS) {
    for (const d of months) total += d;
    starts.push(total);
  }
  return starts;
})();

export function parseBsDate(input) {
  if (input && typeof input === 'object') {
    return { year: Number(input.year), month: Number(input.month), day: Number(input.day) };
  }
  const s = String(input).trim();
  const m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/);
  if (!m) throw new Error('Invalid BS date string: ' + input);
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

export function isValidBsDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < MIN_BS_YEAR || year > MAX_BS_YEAR) return false;
  if (month < 1 || month > 12) return false;
  const len = BS_MONTH_LENGTHS[year - MIN_BS_YEAR][month - 1];
  if (day < 1 || day > len) return false;
  return true;
}

export function getBsMonthLength(year, month) {
  if (year < MIN_BS_YEAR || year > MAX_BS_YEAR) throw new Error('BS year out of range: ' + year);
  if (month < 1 || month > 12) throw new Error('BS month out of range: ' + month);
  return BS_MONTH_LENGTHS[year - MIN_BS_YEAR][month - 1];
}

export function bsToDayNumber(input) {
  const { year, month, day } = parseBsDate(input);
  if (!isValidBsDate(year, month, day)) throw new Error('Invalid BS date');
  const yi = year - MIN_BS_YEAR;
  const months = BS_MONTH_LENGTHS[yi];
  let offset = YEAR_START[yi];
  for (let i = 0; i < month - 1; i++) offset += months[i];
  return REFERENCE_AD_DAY + offset + day - 1;
}

export function bsToAd(input) {
  const dn = bsToDayNumber(input);
  const t = new Date(dn * MS_PER_DAY);
  return new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
}

export function dayNumberToBs(dn) {
  let remaining = dn - REFERENCE_AD_DAY;
  const totalDays = YEAR_START[YEAR_START.length - 1];
  if (remaining < 0 || remaining >= totalDays) return null;
  let yi = 0;
  while (remaining >= YEAR_START[yi + 1]) yi++;
  remaining -= YEAR_START[yi];
  const months = BS_MONTH_LENGTHS[yi];
  let month = 0;
  while (month < MONTHS_PER_YEAR - 1 && remaining >= months[month]) {
    remaining -= months[month];
    month++;
  }
  return { year: MIN_BS_YEAR + yi, month: month + 1, day: remaining + 1 };
}

function toAdDayNumber(adDate) {
  if (adDate instanceof Date) {
    if (Number.isNaN(adDate.getTime())) throw new Error('Invalid AD date');
    return dayNumber(adDate.getFullYear(), adDate.getMonth(), adDate.getDate());
  }
  if (typeof adDate === 'number') {
    const d = new Date(adDate);
    if (Number.isNaN(d.getTime())) throw new Error('Invalid AD date');
    return dayNumber(d.getFullYear(), d.getMonth(), d.getDate());
  }
  if (typeof adDate === 'string') {
    const m = adDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return dayNumber(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const d = new Date(adDate);
    if (Number.isNaN(d.getTime())) throw new Error('Invalid AD date');
    return dayNumber(d.getFullYear(), d.getMonth(), d.getDate());
  }
  throw new Error('Invalid AD date');
}

export function adToBs(adDate) {
  const dn = toAdDayNumber(adDate);
  const bs = dayNumberToBs(dn);
  if (!bs) throw new Error('AD date out of supported range');
  return bs.year + '-' + String(bs.month).padStart(2, '0') + '-' + String(bs.day).padStart(2, '0');
}

export function adToBsObject(adDate) {
  const dn = toAdDayNumber(adDate);
  const bs = dayNumberToBs(dn);
  if (!bs) throw new Error('AD date out of supported range');
  return bs;
}

export function getCurrentBsDate() {
  return adToBs(new Date());
}

export function formatBsDate(input, format) {
  let bs;
  if (input instanceof Date) bs = adToBsObject(input);
  else bs = parseBsDate(input);
  const fmt = format || 'YYYY-MM-DD';
  const y = bs.year;
  const m = bs.month;
  const d = bs.day;
  let out = fmt;
  out = out.replace(/YYYY/g, String(y));
  out = out.replace(/MMMM/g, BS_MONTH_NAMES_EN[m - 1]);
  out = out.replace(/NNNN/g, BS_MONTH_NAMES_NP[m - 1]);
  out = out.replace(/MM/g, String(m).padStart(2, '0'));
  out = out.replace(/DD/g, String(d).padStart(2, '0'));
  return out;
}

export function addBsMonths(bsStr, months) {
  const bs = parseBsDate(bsStr);
  const totalMonths = (bs.year - MIN_BS_YEAR) * 12 + (bs.month - 1) + Number(months);
  const yi = Math.floor(totalMonths / 12);
  const mi = ((totalMonths % 12) + 12) % 12;
  const newYear = MIN_BS_YEAR + yi;
  if (newYear < MIN_BS_YEAR || newYear > MAX_BS_YEAR) throw new Error('BS year out of range after addBsMonths');
  const newMonth = mi + 1;
  const maxDay = BS_MONTH_LENGTHS[newYear - MIN_BS_YEAR][newMonth - 1];
  const newDay = Math.min(bs.day, maxDay);
  return newYear + '-' + String(newMonth).padStart(2, '0') + '-' + String(newDay).padStart(2, '0');
}

export function getValidDueDateBs(year, month, preferredDueDay) {
  const maxDay = getBsMonthLength(Number(year), Number(month));
  const day = Math.min(Number(preferredDueDay), maxDay);
  const clamped = Math.max(1, day);
  return Number(year) + '-' + String(Number(month)).padStart(2, '0') + '-' + String(clamped).padStart(2, '0');
}

export default {
  MIN_BS_YEAR, MAX_BS_YEAR, MONTHS_PER_YEAR,
  BS_MONTH_NAMES_EN, BS_MONTH_NAMES_NP,
  parseBsDate, isValidBsDate, getBsMonthLength, bsToDayNumber, bsToAd,
  dayNumberToBs, adToBs, adToBsObject, getCurrentBsDate, formatBsDate,
  addBsMonths, getValidDueDateBs,
};
