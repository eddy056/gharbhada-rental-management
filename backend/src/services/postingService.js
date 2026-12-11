import LedgerEntry from '../models/LedgerEntry.js';

/**
 * Best-effort posting of auditable LedgerEntry rows.
 * Never throws — accounting entries must not break the business operation.
 */

export async function postRentLedgerEntries(ledger, recordedBy = '') {
  if (!ledger) return;
  try {
    const entries = [];
    if (Number(ledger.rent) > 0) {
      entries.push({
        property: ledger.property,
        unit: ledger.room,
        tenant: ledger.tenant,
        billingCycle: ledger.period,
        entryType: 'DEBIT',
        category: 'RENT',
        amount: Number(ledger.rent),
        description: `Base rent for ${ledger.periodLabelEn || ledger.period}`,
        rentRate: Number(ledger.rent),
        referenceId: ledger.ledgerCode || String(ledger._id),
        referenceModel: 'RentLedger',
        status: 'POSTED',
        recordedBy,
      });
    }
    if (Number(ledger.water) > 0) {
      entries.push({
        property: ledger.property,
        unit: ledger.room,
        tenant: ledger.tenant,
        billingCycle: ledger.period,
        entryType: 'DEBIT',
        category: 'WATER',
        amount: Number(ledger.water),
        description: `Water charge for ${ledger.periodLabelEn || ledger.period}`,
        referenceId: ledger.ledgerCode || String(ledger._id),
        referenceModel: 'RentLedger',
        status: 'POSTED',
        recordedBy,
      });
    }
    if (entries.length) await LedgerEntry.insertMany(entries);
  } catch (err) {
    console.error('[posting] rent ledger entries failed:', err.message);
  }
}

export async function postPaymentEntries(payment, recordedBy = '') {
  if (!payment) return;
  try {
    const Tenant = (await import('../models/Tenant.js')).default;
    const tenant = await Tenant.findById(payment.tenant).lean();
    const entries = (payment.allocations || []).map((a) => ({
      property: tenant?.property || null,
      unit: tenant?.room || null,
      tenant: payment.tenant,
      billingCycle: a.period,
      entryType: 'CREDIT',
      category: 'PAYMENT',
      amount: Number(a.amount),
      description: `Payment ${payment.paymentCode} applied to ${a.period}`,
      referenceId: payment.paymentCode,
      referenceModel: 'Payment',
      status: 'POSTED',
      recordedBy: recordedBy || payment.recordedBy || '',
    }));
    // Attach property/unit from a lookup is optional; keep minimal.
    if (entries.length) await LedgerEntry.insertMany(entries);
  } catch (err) {
    console.error('[posting] payment entries failed:', err.message);
  }
}

export async function voidPaymentEntries(paymentCode, recordedBy = '', reason = '') {
  if (!paymentCode) return;
  try {
    await LedgerEntry.updateMany(
      { referenceId: paymentCode, referenceModel: 'Payment' },
      { $set: { status: 'VOID', voidedAt: new Date(), voidReason: reason } }
    );
  } catch (err) {
    console.error('[posting] void payment entries failed:', err.message);
  }
}

export async function postElectricityEntry({ property, unit, tenant, billingCycle, previousReading, currentReading, ratePerUnit, recordedBy = '' }) {
  try {
    const units = Number(currentReading) - Number(previousReading);
    if (units < 0) throw new Error('Current reading must be >= previous reading');
    const totalCharge = Math.round(units * Number(ratePerUnit) * 100) / 100;
    const entry = await LedgerEntry.create({
      property,
      unit: unit || null,
      tenant,
      billingCycle: billingCycle || '',
      entryType: 'DEBIT',
      category: 'ELECTRICITY',
      amount: totalCharge,
      description: `Electricity charge: ${units} units @ ${ratePerUnit}`,
      meter: {
        previousReading: Number(previousReading),
        currentReading: Number(currentReading),
        units,
        ratePerUnit: Number(ratePerUnit),
        totalCharge,
      },
      referenceModel: 'Meter',
      status: 'POSTED',
      recordedBy,
    });
    return entry;
  } catch (err) {
    console.error('[posting] electricity entry failed:', err.message);
    throw err;
  }
}
