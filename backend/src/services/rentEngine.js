import RentLedger from '../models/RentLedger.js';
import Settings from '../models/Settings.js';
import {
  addBsMonths,
  bsToUtcDate,
  currentPeriod,
  dueDateInfo,
  periodLabel,
  periodOf,
  shiftPeriod,
  todayBs,
  todayUtc,
  parsePeriod,
} from '../utils/bsHelpers.js';
import { getBsMonthLength } from '../../../shared/bsDateEngine.js';
import { nextLedgerCode } from './sequence.js';

/** The last BS month that has fully ended. The running month is never billed. */
export function lastCompletedPeriod() {
  return shiftPeriod(currentPeriod(), -1);
}

/** Bills may only be issued for months before the running BS month. */
export function isBillablePeriod(period) {
  return Boolean(parsePeriod(period)) && String(period) < currentPeriod();
}

export function monthsBetween(fromPeriod, toPeriod) {
  const [fy, fm] = String(fromPeriod).split('-').map(Number);
  const [ty, tm] = String(toPeriod).split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

export function incrementEffectiveBs(leaseStartBs, cycleMonths, cycleNumber) {
  return `${addBsMonths(`${periodOf(leaseStartBs)}-01`, cycleMonths * cycleNumber)}`;
}

/**
 * Rent applicable in a given BS month.
 * Compounding: originalRent × (1 + pct/100) ^ completedCycles.
 * Water is added separately and never compounded.
 */
export function rentForPeriod(tenant, period, settings) {
  const cycleMonths = settings?.incrementCycleMonths || 24;
  const percent = settings?.rentIncrementPercent ?? 10;
  const diff = monthsBetween(periodOf(tenant.leaseStartBs), period);
  const cycles = Math.max(0, Math.floor(diff / cycleMonths));
  const rent = Math.round(Number(tenant.originalRent) * Math.pow(1 + percent / 100, cycles));
  const water = tenant.waterEnabled ? Number(tenant.waterCharge || 0) : 0;
  return { rent, water, totalDue: rent + water, cycles };
}

export function incrementSchedule(tenant, settings, asOfPeriod = null) {
  const cycleMonths = settings?.incrementCycleMonths || 24;
  const percent = settings?.rentIncrementPercent ?? 10;
  const start = periodOf(tenant.leaseStartBs);
  const leaseEnd = tenant.leaseEndBs ? periodOf(tenant.leaseEndBs) : null;
  const limit = asOfPeriod || currentPeriod();
  const totalCycles = Math.max(0, Math.floor(monthsBetween(start, limit) / cycleMonths));

  const rows = [];
  for (let n = 1; n <= totalCycles; n++) {
    const effectiveBs = incrementEffectiveBs(tenant.leaseStartBs, cycleMonths, n);
    if (leaseEnd && effectiveBs > leaseEnd) break;
    rows.push({
      incrementNumber: n,
      effectiveBs,
      effectiveAd: bsToUtcDate(effectiveBs),
      previousRent: Math.round(Number(tenant.originalRent) * Math.pow(1 + percent / 100, n - 1)),
      newRent: Math.round(Number(tenant.originalRent) * Math.pow(1 + percent / 100, n)),
      increasePercent: percent,
    });
  }

  let next = null;
  let n = totalCycles + 1;
  while (!next) {
    const effectiveBs = incrementEffectiveBs(tenant.leaseStartBs, cycleMonths, n);
    if (leaseEnd && effectiveBs > leaseEnd) break;
    if (effectiveBs > limit) next = { incrementNumber: n, effectiveBs, effectiveAd: bsToUtcDate(effectiveBs) };
    n += 1;
  }

  return { rows, next, completed: rows.length };
}

export function billableInPeriod(tenant, period) {
  if (tenant.status !== 'active') return false;
  const start = periodOf(tenant.leaseStartBs);
  if (start > period) return false;
  if (tenant.leaseEndBs && period > periodOf(tenant.leaseEndBs)) return false;
  if (tenant.movedOutBs && period > periodOf(tenant.movedOutBs)) return false;
  return true;
}

export function statusFor(ledger, today = todayUtc()) {
  if (Number(ledger.amountPaid) >= Number(ledger.totalDue)) return 'paid';
  if (Number(ledger.amountPaid) > 0) return 'partial';
  // A bill only becomes overdue once its billing month has ended — the current
  // running month stays 'unpaid' until the month closes, even past the due day.
  if (ledger.period && ledger.period >= currentPeriod()) return 'unpaid';
  if (ledger.dueDateAd && new Date(ledger.dueDateAd) < today) return 'overdue';
  return 'unpaid';
}

export function daysOverdue(ledger, today = todayUtc()) {
  if (Number(ledger.amountPaid) >= Number(ledger.totalDue)) return 0;
  if (ledger.period && ledger.period >= currentPeriod()) return 0;
  const due = new Date(ledger.dueDateAd);
  const diff = Math.round((today.getTime() - due.getTime()) / 86400000);
  return Math.max(0, diff);
}

/** Builds the ledger document body for one tenant + one BS month. */
export function buildLedgerPayload(tenant, period, settings, options = {}) {
  const label = periodLabel(period);
  const { rent, water, totalDue } = options.prorate
    ? proratedAmounts(tenant, period, settings)
    : rentForPeriod(tenant, period, settings);
  const due = dueDateInfo(period, tenant.dueDay ?? settings.defaultDueDay);
  return {
    tenant: tenant._id,
    tenantCode: tenant.tenantCode,
    tenantName: tenant.name,
    property: tenant.property?._id || tenant.property,
    propertyName: options.propertyName ?? tenant.propertyName ?? '',
    room: tenant.room?._id || tenant.room,
    roomNumber: options.roomNumber ?? tenant.roomNumber ?? '',
    period,
    periodLabelEn: label.en,
    periodLabelNp: label.np,
    periodAd: bsToUtcDate(`${period}-01`),
    rent,
    water,
    totalDue,
    amountPaid: 0,
    dueDateBs: due.bs,
    dueDateAd: due.ad,
    dueDayAdjusted: due.adjusted,
    status: period < currentPeriod() && due.ad < todayUtc() ? 'overdue' : 'unpaid',
    notes: options.notes || '',
  };
}

export function proratedAmounts(tenant, period, settings) {
  const { rent, water, totalDue } = rentForPeriod(tenant, period, settings);
  const [y, m] = period.split('-').map(Number);
  const monthLen = getBsMonthLength(y, m);
  const startDay = periodOf(tenant.leaseStartBs) === period
    ? Number(String(tenant.leaseStartBs).split('-')[2]) || 1
    : 1;
  if (startDay <= 1) return { rent, water, totalDue };
  const days = monthLen - startDay + 1;
  const proratedRent = Math.round((rent * days) / monthLen);
  return {
    rent: proratedRent,
    water,
    totalDue: proratedRent + water,
    prorated: { days, monthLen },
  };
}

/**
 * Preview for tenant registration: eligible historical BS months from lease start
 * through the last COMPLETED month (the running month is excluded).
 */
export async function previewHistoricalRent(input, settingsOverride = null) {
  const settings = settingsOverride || (await Settings.getSingleton());
  const current = currentPeriod();
  const lastCompleted = shiftPeriod(current, -1);
  const startPeriod = periodOf(input.leaseStartBs);
  const leaseEndPeriod = input.leaseEndBs ? periodOf(input.leaseEndBs) : null;

  let endPeriod = lastCompleted;
  if (leaseEndPeriod && leaseEndPeriod < endPeriod) endPeriod = leaseEndPeriod;

  const months = [];
  let cursor = startPeriod;
  let guard = 0;
  while (cursor <= endPeriod && guard < 400) {
    guard += 1;
    const isFirst = cursor === startPeriod;
    const amounts =
      input.prorateFirstMonth && isFirst
        ? proratedAmounts(
            { ...input, tenantCode: 'PREVIEW', originalRent: input.originalRent },
            cursor,
            settings
          )
        : rentForPeriod(input, cursor, settings);
    const due = dueDateInfo(cursor, input.dueDay ?? settings.defaultDueDay);
    months.push({
      period: cursor,
      label: periodLabel(cursor),
      rent: amounts.rent,
      water: amounts.water,
      totalDue: amounts.totalDue,
      dueDateBs: due.bs,
      dueDateAd: due.ad,
      dueDayAdjusted: due.adjusted,
      prorated: Boolean(amounts.prorated),
      daysInMonth: getBsMonthLength(Number(cursor.slice(0, 4)), Number(cursor.slice(5, 7))),
    });
    cursor = shiftPeriod(cursor, 1);
  }

  const totals = months.reduce(
    (acc, m) => {
      acc.rent += m.rent;
      acc.water += m.water;
      acc.total += m.totalDue;
      return acc;
    },
    { rent: 0, water: 0, total: 0 }
  );

  const schedule = incrementSchedule(input, settings, current);
  const currentRent = rentForPeriod(input, current, settings);

  return {
    months,
    totals,
    count: months.length,
    firstMonth: months[0]?.period || null,
    lastMonth: months[months.length - 1]?.period || null,
    currentPeriod: current,
    currentRent: currentRent.rent,
    currentWater: currentRent.water,
    increments: schedule.rows,
    completedIncrements: schedule.completed,
    nextIncrement: schedule.next,
    settings: {
      incrementPercent: settings.rentIncrementPercent,
      incrementCycleMonths: settings.incrementCycleMonths,
      defaultWaterCharge: settings.defaultWaterCharge,
    },
  };
}

export async function generateHistoricalLedgers(
  tenant,
  settings,
  { prorateFirstMonth = false, session = null, propertyName = '', roomNumber = '' } = {}
) {
  const current = currentPeriod();
  const lastCompleted = shiftPeriod(current, -1);
  const startPeriod = periodOf(tenant.leaseStartBs);
  let endPeriod = lastCompleted;
  if (tenant.leaseEndBs && periodOf(tenant.leaseEndBs) < endPeriod) endPeriod = periodOf(tenant.leaseEndBs);
  if (startPeriod > endPeriod) return { created: 0, codes: [] };

  const codes = [];
  let cursor = startPeriod;
  while (cursor <= endPeriod) {
    const exists = await RentLedger.findOne({ tenant: tenant._id, period: cursor }).session(session);
    if (!exists) {
      const payload = buildLedgerPayload(tenant, cursor, settings, {
        propertyName,
        roomNumber,
        prorate: prorateFirstMonth && cursor === startPeriod,
        notes:
          prorateFirstMonth && cursor === startPeriod
            ? 'First month prorated at registration'
            : 'Historical rent generated at registration',
      });
      payload.ledgerCode = await nextLedgerCode(cursor);
      const [doc] = await RentLedger.create([payload], session ? { session } : undefined);
      codes.push(doc.ledgerCode);
      const { postRentLedgerEntries } = await import('./postingService.js');
      await postRentLedgerEntries(doc, '');
    }
    cursor = shiftPeriod(cursor, 1);
  }
  return { created: codes.length, codes };
}

export async function generateMonthlyRent(period, settingsOverride = null, session = null) {
  if (!parsePeriod(period)) throw new Error('Invalid BS month, expected YYYY-MM');
  if (!isBillablePeriod(period)) {
    throw new Error('Only months that have fully ended can be billed. The current BS month stays unbilled until it closes.');
  }
  const settings = settingsOverride || (await Settings.getSingleton());
  const Tenant = (await import('../models/Tenant.js')).default;
  const tenants = await Tenant.find({ status: 'active' })
    .populate('property', 'name')
    .populate('room', 'roomNumber');

  const generated = [];
  const skipped = [];
  for (const tenant of tenants) {
    if (!billableInPeriod(tenant, period)) {
      skipped.push({ tenant: tenant.name, reason: 'Not billable for this month' });
      continue;
    }
    const exists = await RentLedger.findOne({ tenant: tenant._id, period }).session(session);
    if (exists) {
      skipped.push({ tenant: tenant.name, reason: 'Bill already exists' });
      continue;
    }
    const payload = buildLedgerPayload(
      tenant,
      period,
      settings,
      { notes: 'Monthly rent generated automatically' }
    );
    payload.propertyName = tenant.property?.name || '';
    payload.roomNumber = tenant.room?.roomNumber || '';
    payload.ledgerCode = await nextLedgerCode(period);
    const [doc] = await RentLedger.create([payload], session ? { session } : undefined);
    generated.push({ tenant: tenant.name, code: doc.ledgerCode, totalDue: doc.totalDue });
    const { postRentLedgerEntries } = await import('./postingService.js');
    await postRentLedgerEntries(doc, '');
  }
  return { period, processed: tenants.length, generated: generated.length, skipped: skipped.length, entries: generated, skippedDetail: skipped };
}

export async function previewMonthlyRent(period, settingsOverride = null) {
  const settings = settingsOverride || (await Settings.getSingleton());
  if (!isBillablePeriod(period)) {
    return {
      period,
      label: periodLabel(period),
      rows: [],
      totals: { rent: 0, water: 0, total: 0 },
      count: 0,
      locked: true,
      message: 'The current BS month is still running, so no bill can be issued yet.',
    };
  }
  const Tenant = (await import('../models/Tenant.js')).default;
  const tenants = await Tenant.find({ status: 'active' })
    .populate('property', 'name')
    .populate('room', 'roomNumber');
  const rows = [];
  let totalRent = 0;
  let totalWater = 0;
  for (const tenant of tenants) {
    if (!billableInPeriod(tenant, period)) continue;
    const exists = await RentLedger.findOne({ tenant: tenant._id, period });
    if (exists) continue;
    const amounts = rentForPeriod(tenant, period, settings);
    totalRent += amounts.rent;
    totalWater += amounts.water;
    rows.push({
      tenantId: tenant._id,
      tenantCode: tenant.tenantCode,
      tenantName: tenant.name,
      propertyName: tenant.property?.name || '',
      roomNumber: tenant.room?.roomNumber || '',
      rent: amounts.rent,
      water: amounts.water,
      totalDue: amounts.totalDue,
      incrementsApplied: amounts.cycles,
    });
  }
  return {
    period,
    label: periodLabel(period),
    rows,
    totals: { rent: totalRent, water: totalWater, total: totalRent + totalWater },
    count: rows.length,
  };
}

export async function refreshLedgerPaymentState(ledgerId, session = null) {
  const Payment = (await import('../models/Payment.js')).default;
  const ledger = await RentLedger.findById(ledgerId).session(session);
  if (!ledger) return null;
  const payments = await Payment.find({ voided: false, 'allocations.ledger': ledger._id }).session(session);
  let paid = 0;
  for (const p of payments) {
    for (const a of p.allocations) {
      if (String(a.ledger) === String(ledger._id)) paid += Number(a.amount);
    }
  }
  ledger.amountPaid = Math.min(paid, Number(ledger.totalDue));
  ledger.status = statusFor(ledger);
  await ledger.save(session ? { session } : undefined);
  return ledger;
}

export async function sweepOverdue() {
  const today = todayUtc();
  const result = await RentLedger.updateMany(
    { status: { $in: ['unpaid', 'partial'] }, period: { $lt: currentPeriod() }, dueDateAd: { $lt: today } },
    { $set: { status: 'overdue' } }
  );
  return { updated: result.modifiedCount };
}

export { todayBs };
