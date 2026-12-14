import mongoose from 'mongoose';

const partnerPayoutSchema = new mongoose.Schema(
  {
    partner: { type: mongoose.Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    paymentDateBs: { type: String, required: true },
    paymentDateAd: { type: Date, required: true, index: true },
    paymentMethod: {
      type: String,
      enum: ['cash', 'esewa', 'khalti', 'bank', 'other'],
      default: 'cash',
    },
    referenceNote: { type: String, trim: true, default: '' },
    forMonthYear: { type: String, trim: true, default: '' },
    recordedBy: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

partnerPayoutSchema.index({ partner: 1, paymentDateAd: -1 });

export default mongoose.model('PartnerPayout', partnerPayoutSchema);
