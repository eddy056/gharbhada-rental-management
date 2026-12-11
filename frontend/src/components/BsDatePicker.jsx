import { CalendarDays } from 'lucide-react';
import { BS_MONTH_NAMES_EN, getBsMonthLength, todayBs } from '../lib/bs';
import { Select } from './ui/Field';

/**
 * Bikram Sambat date picker — year / month / day selects driven by the shared
 * engine so impossible days (e.g. 32 Jestha) simply cannot be chosen.
 */
export default function BsDatePicker({ value, onChange, fromYear = 2007, toYear = 2095, disabled = false }) {
  const parsed = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split('-').map(Number) : null;
  const now = todayBs().split('-').map(Number);
  const year = parsed?.[0] || now[0];
  const month = parsed?.[1] || now[1];
  const day = parsed?.[2] || now[2];

  const years = [];
  for (let y = fromYear; y <= toYear; y++) years.push(y);
  const maxDay = getBsMonthLength(year, month);

  const emit = (nextYear, nextMonth, nextDay) => {
    const len = getBsMonthLength(nextYear, nextMonth);
    const clampedDay = Math.min(nextDay, len);
    onChange(`${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`);
  };

  const compact = 'px-2 pr-7 text-[13px]';

  return (
    <div className="grid min-w-0 grid-cols-[1.05fr_1.25fr_0.8fr_auto] items-center gap-1.5">
      <Select
        aria-label="BS year"
        value={year}
        disabled={disabled}
        className={compact}
        onChange={(e) => emit(Number(e.target.value), month, day)}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </Select>
      <Select
        aria-label="BS month"
        value={month}
        disabled={disabled}
        className={compact}
        onChange={(e) => emit(year, Number(e.target.value), day)}
      >
        {BS_MONTH_NAMES_EN.map((m, i) => (
          <option key={m} value={i + 1}>
            {m}
          </option>
        ))}
      </Select>
      <Select
        aria-label="BS day"
        value={Math.min(day, maxDay)}
        disabled={disabled}
        className={compact}
        onChange={(e) => emit(year, month, Number(e.target.value))}
      >
        {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </Select>
      <button
        type="button"
        onClick={() => onChange(todayBs())}
        disabled={disabled}
        title="Set to today (BS)"
        className="flex h-10 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-brand-300 hover:text-brand-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
      >
        <CalendarDays size={15} />
      </button>
    </div>
  );
}
