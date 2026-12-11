import mongoose from 'mongoose';

/** Atomic sequence generator for human-readable IDs (TNT-0001, PAY-0001 …). */
const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { versionKey: false }
);

counterSchema.statics.next = async function next(key) {
  const doc = await this.findByIdAndUpdate(key, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return doc.seq;
};

export default mongoose.model('Counter', counterSchema);
