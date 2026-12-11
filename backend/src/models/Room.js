import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    roomCode: { type: String, unique: true, sparse: true, index: true },
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    roomNumber: { type: String, required: true, trim: true },
    floor: { type: Number, default: 0 },
    type: {
      type: String,
      enum: ['single', '1BHK', '2BHK', '3BHK', 'studio', 'shop', 'office'],
      default: '1BHK',
    },
    rentAmount: { type: Number, required: true, min: 0 },
    deposit: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['vacant', 'occupied', 'maintenance', 'reserved'],
      default: 'vacant',
      index: true,
    },
    facilities: { type: [String], default: [] },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

roomSchema.index({ property: 1, roomNumber: 1 }, { unique: true });

export default mongoose.model('Room', roomSchema);
