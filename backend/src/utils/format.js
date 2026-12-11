import { formatBsDate as formatBsDateEngine } from '../../../shared/bsDateEngine.js';

export function npr(value) {
  const num = Number(value || 0);
  return `NPR ${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function formatBsDate(bsStr, pattern = 'DD MMMM YYYY') {
  if (!bsStr) return '';
  try {
    return formatBsDateEngine(bsStr, pattern);
  } catch {
    return String(bsStr);
  }
}

export function csvEscape(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

export function toCsv(headers, rows) {
  return [headers, ...rows]
    .map((row) => row.map(csvEscape).join(','))
    .join('\r\n');
}
