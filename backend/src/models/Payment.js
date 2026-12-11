import mongoose from 'mongoose';

const allocationSchema = new mongoose.Schema(
  {
    ledger: { type: mongoose.Schema.Types.ObjectId, ref: 'RentLedger', required: true },
    period: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    paymentCode: { type: String, required: true, unique: true, index: true },
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    tenantCode: { type: String, default: '' },
    tenantName: { type: String, required: true },
    propertyName: { type: String, default: '' },
    roomNumber: { type: String, default: '' },

    amount: { type: Number, required: true, min: 1 },
    allocations: { type: [allocationSchema], default: [] },
    method: {
      type: String,
      enum: ['cash', 'bank', 'digital', 'other'],
      default: 'cash',
    },
    reference: { type: String, trim: true, default: '' },
    receiptUrl: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },

    paidOnBs: { type: String, required: true },
    paidOnAd: { type: Date, required: true, index: true },
    recordedBy: { type: String, default: '' },

    voided: { type: Boolean, default: false, index: true },
    voidedAt: { type: Date, default: null },
    voidedBy: { type: String, default: '' },
    voidReason: { type: String, trim: true, default: '' },

    idempotencyKey: { type: String, default: null },
  },
  { timestamps: true }
);

paymentSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } }, name: 'idempotency_unique' }
);

export default mongoose.model('Payment', paymentSchema);
