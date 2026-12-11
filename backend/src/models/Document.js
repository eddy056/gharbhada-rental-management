import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['agreement', 'id', 'receipt', 'photo', 'other'],
      default: 'other',
      index: true,
    },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', default: null, index: true },
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', default: null, index: true },
    bsYear: { type: String, default: '' },
    url: { type: String, required: true, trim: true },
    notes: { type: String, default: '' },
    uploadedBy: { type: String, default: '' },
  },
  { timestamps: true }
);

documentSchema.index({ bsYear: 1, category: 1 });

export default mongoose.model('Document', documentSchema);
