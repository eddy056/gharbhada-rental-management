import mongoose from 'mongoose';

const automationLogSchema = new mongoose.Schema(
  {
    logId: { type: String, required: true, unique: true, index: true },
    operation: { type: String, required: true, index: true },
    status: { type: String, enum: ['success', 'failed'], default: 'success' },
    recordsProcessed: { type: Number, default: 0 },
    recordsGenerated: { type: Number, default: 0 },
    amount: { type: Number, default: null },
    errorDetails: { type: String, default: '' },
    notes: { type: String, default: '' },
    dateBs: { type: String, required: true },
    dateAd: { type: Date, required: true, index: true },
    userName: { type: String, default: 'System' },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

automationLogSchema.index({ createdAt: -1 });

export default mongoose.model('AutomationLog', automationLogSchema);
