import { describe, expect, it } from 'vitest';
import { getBsMonthLength, isValidBsDate } from '../../shared/bsDateEngine.js';
import {
  buildLedgerPayload,
  incrementSchedule,
  monthsBetween,
  proratedAmounts,
  rentForPeriod,
  statusFor,
} from '../src/services/rentEngine.js';

const settings = {
  incrementCycleMonths: 24,
  rentIncrementPercent: 10,
  defaultDueDay: 5,
  defaultWaterCharge: 200,
};

const tenant = {
  leaseStartBs: '2080-01-15',
  originalRent: 15000,
  waterEnabled: true,
  waterCharge: 200,
  dueDay: 5,
};

describe('2-year 10% compounding rent engine', () => {
  it('keeps the original rent before 24 completed months', () => {
    expect(rentForPeriod(tenant, '2080-01', settings).rent).toBe(15000);
    expect(rentForPeriod(tenant, '2081-12', settings).rent).toBe(15000);
  });

  it('applies 10% at each 2-year anniversary (spec example)', () => {
    expect(rentForPeriod(tenant, '2082-01', settings).rent).toBe(16500);
    expect(rentForPeriod(tenant, '2084-01', settings).rent).toBe(18150);
    expect(rentForPeriod(tenant, '2086-01', settings).rent).toBe(19965);
  });

  it('never compounds the water charge', () => {
    const atTwoYears = rentForPeriod(tenant, '2082-01', settings);
    expect(atTwoYears.water).toBe(200);
    expect(atTwoYears.totalDue).toBe(16700);
    expect(rentForPeriod({ ...tenant, waterEnabled: false }, '2082-01', settings).water).toBe(0);
  });

  it('lists increment history with effective BS dates', () => {
    const schedule = incrementSchedule(tenant, settings, '2085-06');
    expect(schedule.rows.map((r) => r.effectiveBs)).toEqual(['2082-01-01', '2084-01-01']);
    expect(schedule.rows.map((r) => r.newRent)).toEqual([16500, 18150]);
    expect(schedule.completed).toBe(2);
    expect(schedule.next.effectiveBs).toBe('2086-01-01');
  });

  it('computes month distance across year boundaries', () => {
    expect(monthsBetween('2081-12', '2082-01')).toBe(1);
    expect(monthsBetween('2082-01', '2081-12')).toBe(-1);
    expect(monthsBetween('2080-01', '2082-01')).toBe(24);
  });
});

describe('due date clamping on short BS months', () => {
  it('clamps day 32 to the real length of the month', () => {
    const shortMonth = ['2081-09', '2081-10', '2081-11', '2082-01'].find(
      (period) => getBsMonthLength(Number(period.slice(0, 4)), Number(period.slice(5, 7))) < 32
    );
    expect(shortMonth).toBeTruthy();
    const [year, month] = shortMonth.split('-').map(Number);
    const length = getBsMonthLength(year, month);
    const payload = buildLedgerPayload(
      {
        _id: '65f000000000000000000001',
        tenantCode: 'TNT-0001',
        name: 'Clamp Test',
        property: '65f000000000000000000002',
        room: '65f000000000000000000003',
        ...tenant,
        dueDay: 32,
        leaseStartBs: `${shortMonth}-01`,
      },
      shortMonth,
      settings
    );
    const day = Number(payload.dueDateBs.split('-')[2]);
    expect(day).toBe(length);
    expect(payload.dueDayAdjusted).toBe(true);
    expect(isValidBsDate(year, month, day)).toBe(true);
  });

  it('prorates the first month only when requested', () => {
    const days = getBsMonthLength(2082, 1);
    const result = proratedAmounts(
      { ...tenant, leaseStartBs: '2082-01-16' },
      '2082-01',
      settings
    );
    const expectedRent = Math.round((15000 * (days - 15)) / days);
    expect(result.rent).toBe(expectedRent);
    expect(result.water).toBe(200);
  });
});

describe('ledger status rules', () => {
  const today = new Date(Date.UTC(2026, 0, 1));
  const base = { totalDue: 1000, amountPaid: 0, dueDateAd: new Date(Date.UTC(2025, 11, 1)) };

  it('marks paid when fully settled', () => {
    expect(statusFor({ ...base, amountPaid: 1000 }, today)).toBe('paid');
  });
  it('marks partial when some money arrived', () => {
    expect(statusFor({ ...base, amountPaid: 400 }, today)).toBe('partial');
  });
  it('marks overdue only after the AD due date passes', () => {
    expect(statusFor(base, today)).toBe('overdue');
    expect(statusFor({ ...base, dueDateAd: new Date(Date.UTC(2026, 1, 1)) }, today)).toBe('unpaid');
  });
});
