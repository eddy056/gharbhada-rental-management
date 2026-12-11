import mongoose from 'mongoose';

const rentLedgerSchema = new mongoose.Schema(
  {
    ledgerCode: { type: String, required: true, unique: true, index: true },
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    tenantCode: { type: String, required: true },
    tenantName: { type: String, required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    propertyName: { type: String, default: '' },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    roomNumber: { type: String, default: '' },

    /** Billing month in Bikram Sambat, YYYY-MM */
    period: { type: String, required: true, index: true },
    periodLabelEn: { type: String, required: true },
    periodLabelNp: { type: String, required: true },
    periodAd: { type: Date, required: true },

    rent: { type: Number, required: true, min: 0 },
    water: { type: Number, default: 0, min: 0 },
    totalDue: { type: Number, required: true, min: 0 },
    amountPaid: { type: Number, default: 0, min: 0 },

    dueDateBs: { type: String, required: true },
    dueDateAd: { type: Date, required: true, index: true },
    dueDayAdjusted: { type: Boolean, default: false },

    status: {
      type: String,
      enum: ['paid', 'partial', 'unpaid', 'overdue'],
      default: 'unpaid',
      index: true,
    },
    reminderStatus: {
      type: String,
      enum: ['none', 'prepared'],
      default: 'none',
    },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

// One bill per tenant per BS month — the hard duplicate guard.
rentLedgerSchema.index({ tenant: 1, period: 1 }, { unique: true, name: 'tenant_period_unique' });
rentLedgerSchema.index({ period: 1, status: 1 });

export default mongoose.model('RentLedger', rentLedgerSchema);
