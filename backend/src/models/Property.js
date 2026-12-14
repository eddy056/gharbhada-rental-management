import mongoose from 'mongoose';

const propertySchema = new mongoose.Schema(
  {
    propertyCode: { type: String, unique: true, sparse: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    address: { type: String, required: true, trim: true },
    city: { type: String, trim: true, default: 'Kathmandu' },
    type: {
      type: String,
      enum: ['apartment', 'house', 'hostel', 'commercial', 'land'],
      default: 'apartment',
    },
    floors: { type: Number, default: 1, min: 0 },
    ownerName: { type: String, trim: true, default: '' },
    ownerPhone: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    amenities: { type: [String], default: [] },
    imageUrl: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

propertySchema.index({ name: 1 });

export default mongoose.model('Property', propertySchema);
