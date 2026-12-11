import mongoose from 'mongoose';

const ledgerEntrySchema = new mongoose.Schema(
  {
    entryCode: { type: String, unique: true, sparse: true, index: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    unit: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', default: null, index: true },
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },

    billingCycle: { type: String, default: '' }, // BS period YYYY-MM
    entryType: { type: String, enum: ['DEBIT', 'CREDIT'], required: true, index: true },
    category: {
      type: String,
      enum: ['RENT', 'ELECTRICITY', 'WATER', 'ADVANCE', 'ADJUSTMENT', 'PAYMENT'],
      required: true,
      index: true,
    },
    amount: { type: Number, required: true, min: 0 },
    description: { type: String, default: '' },

    // Meter & rate snapshots (immutable once posted)
    meter: {
      previousReading: { type: Number, default: null },
      currentReading: { type: Number, default: null },
      units: { type: Number, default: null },
      ratePerUnit: { type: Number, default: null },
      totalCharge: { type: Number, default: null },
    },
    rentRate: { type: Number, default: null }, // snapshot of monthly rent at billing

    referenceId: { type: String, default: '' }, // payment code, ledger id, etc.
    referenceModel: { type: String, default: '' },
    status: { type: String, enum: ['POSTED', 'PENDING_VERIFICATION', 'VOID'], default: 'POSTED', index: true },

    recordedBy: { type: String, default: '' },
    voidedAt: { type: Date, default: null },
    voidReason: { type: String, default: '' },
  },
  { timestamps: true }
);

ledgerEntrySchema.index({ tenant: 1, billingCycle: 1, createdAt: 1 });

export default mongoose.model('LedgerEntry', ledgerEntrySchema);
