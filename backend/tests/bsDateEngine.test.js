import { describe, it, expect } from 'vitest';
import * as bs from '../../shared/bsDateEngine.js';

describe('BS date engine - basics', () => {
  it('converts BS 2000-01-01 to AD 1943-04-14', () => {
    const ad = bs.bsToAd('2000-01-01');
    expect(ad.getFullYear()).toBe(1943);
    expect(ad.getMonth()).toBe(3); // April
    expect(ad.getDate()).toBe(14);
  });

  it('converts AD 1943-04-14 to BS 2000-01-01', () => {
    expect(bs.adToBs(new Date(1943, 3, 14))).toBe('2000-01-01');
  });

  it('round-trips every day of 2000-2100', () => {
    let bad = 0;
    for (let y = 2000; y <= 2100; y++) {
      for (let m = 1; m <= 12; m++) {
        const len = bs.getBsMonthLength(y, m);
        for (let d = 1; d <= len; d++) {
          const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const ad = bs.bsToAd(s);
          const back = bs.adToBs(ad);
          if (back !== s) bad++;
        }
      }
    }
    expect(bad).toBe(0);
  });

  it('getBsMonthLength clamps correctly', () => {
    expect(bs.getBsMonthLength(2081, 2)).toBe(32);
  });

  it('getValidDueDateBs clamps day 31/32', () => {
    // month with 29 days (Bhadra? find a 29-day month)
    expect(bs.getValidDueDateBs(2081, 9, 31)).toBe('2081-09-29');
  });

  it('addBsMonths clamps day to month length', () => {
    // 2081-01-31 + 1 month -> Jestha has 32 days, no clamp needed for 31
    expect(bs.addBsMonths('2081-01-31', 1)).toBe('2081-02-31');
  });

  it('formatBsDate formats month names', () => {
    expect(bs.formatBsDate('2081-05-15', 'DD MMMM YYYY')).toBe('15 Bhadra 2081');
  });

  it('getCurrentBsDate returns YYYY-MM-DD', () => {
    expect(bs.getCurrentBsDate()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('isValidBsDate rejects invalid days', () => {
    expect(bs.isValidBsDate(2081, 9, 30)).toBe(false);
    expect(bs.isValidBsDate(2081, 9, 29)).toBe(true);
  });

  it('throws on out-of-range year', () => {
    expect(() => bs.bsToAd('1999-01-01')).toThrow();
    expect(() => bs.bsToAd('2101-01-01')).toThrow();
  });
});
