import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true },
    orgName: { type: String, default: 'GharBhada Rental' },
    orgPhone: { type: String, default: '' },
    orgEmail: { type: String, trim: true, lowercase: true, default: '' },
    whatsappNumber: { type: String, trim: true, default: '' },
    viberNumber: { type: String, trim: true, default: '' },
    siteTagline: { type: String, trim: true, default: 'Comfortable rental homes in Nepal.' },
    orgAddress: { type: String, default: 'Kathmandu, Nepal' },
    currency: { type: String, default: 'NPR' },
    defaultWaterCharge: { type: Number, default: 200, min: 0 },
    waterEnabledByDefault: { type: Boolean, default: true },
    rentIncrementPercent: { type: Number, default: 10, min: 0, max: 100 },
    incrementCycleMonths: { type: Number, default: 24, min: 1 },
    defaultDueDay: { type: Number, default: 5, min: 1, max: 32 },
    gracePeriodDays: { type: Number, default: 3, min: 0, max: 60 },
    reminderDaysBefore: { type: Number, default: 3, min: 0, max: 30 },
    autoGenerate: { type: Boolean, default: true },
    configured: { type: Boolean, default: true },
  },
  { timestamps: true }
);

settingsSchema.statics.getSingleton = async function getSingleton() {
  let doc = await this.findOne({ key: 'global' });
  if (!doc) doc = await this.create({ key: 'global' });
  return doc;
};

export default mongoose.model('Settings', settingsSchema);
