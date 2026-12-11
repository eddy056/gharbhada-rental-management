import mongoose from 'mongoose';

/** Immutable record of every 2-year compounding rent increment. */
const rentHistorySchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    tenantCode: { type: String, required: true },
    tenantName: { type: String, required: true },
    originalRent: { type: Number, required: true },
    incrementNumber: { type: Number, required: true },
    effectiveBs: { type: String, required: true },
    effectiveAd: { type: Date, required: true },
    previousRent: { type: Number, required: true },
    increasePercent: { type: Number, required: true },
    newRent: { type: Number, required: true },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

rentHistorySchema.index({ tenant: 1, incrementNumber: 1 }, { unique: true, name: 'tenant_increment_unique' });

export default mongoose.model('RentHistory', rentHistorySchema);
