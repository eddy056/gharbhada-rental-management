import mongoose from 'mongoose';

/** One row per calendar day (AD) holding the observed gold and EUR rates. */
const rateSnapshotSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true, index: true }, // YYYY-MM-DD (AD)
    goldPerTola: { type: Number, default: null },
    eurNpr: { type: Number, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('RateSnapshot', rateSnapshotSchema);
