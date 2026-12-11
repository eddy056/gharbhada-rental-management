import mongoose from 'mongoose';

/** Audit of every reminder prepared from the Reminder Center. */
const reminderSchema = new mongoose.Schema(
  {
    ledger: { type: mongoose.Schema.Types.ObjectId, ref: 'RentLedger', required: true, index: true },
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true },
    tenantName: { type: String, required: true },
    phone: { type: String, default: '' },
    channel: { type: String, enum: ['whatsapp', 'sms', 'call'], default: 'whatsapp' },
    message: { type: String, default: '' },
    preparedBy: { type: String, default: '' },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Reminder', reminderSchema);
