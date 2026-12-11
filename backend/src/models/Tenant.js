import mongoose from 'mongoose';

const tenantSchema = new mongoose.Schema(
  {
    tenantCode: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    idType: {
      type: String,
      enum: ['citizenship', 'passport', 'license', 'national-id', 'other'],
      default: 'citizenship',
    },
    idNumber: { type: String, trim: true, default: '' },
    permanentAddress: { type: String, trim: true, default: '' },
    emergencyContactName: { type: String, trim: true, default: '' },
    emergencyContactPhone: { type: String, trim: true, default: '' },

    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },

    originalRent: { type: Number, required: true, min: 0 },
    monthlyRent: { type: Number, required: true, min: 0 },
    waterEnabled: { type: Boolean, default: true },
    waterCharge: { type: Number, default: 200, min: 0 },

    dueDay: { type: Number, default: 5, min: 1, max: 32 },

    leaseStartBs: { type: String, required: true },
    leaseStartAd: { type: Date, required: true },
    leaseEndBs: { type: String, default: '' },
    leaseEndAd: { type: Date, default: null },

    status: {
      type: String,
      enum: ['active', 'inactive', 'moved-out'],
      default: 'active',
      index: true,
    },
    movedOutBs: { type: String, default: '' },
    movedOutAd: { type: Date, default: null },
    movedOutReason: { type: String, trim: true, default: '' },

    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// One active tenant per phone number.
tenantSchema.index(
  { phone: 1 },
  { unique: true, partialFilterExpression: { status: 'active' }, name: 'active_phone_unique' }
);
tenantSchema.index({ name: 'text', phone: 'text' });

export default mongoose.model('Tenant', tenantSchema);
