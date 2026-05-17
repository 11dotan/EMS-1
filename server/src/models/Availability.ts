import mongoose, { Schema, Document } from 'mongoose';

export type AvailabilityStatus = 'preferred' | 'available' | 'unavailable';

export interface IAvailability extends Document {
  employeeId: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  templateId: mongoose.Types.ObjectId;
  weekStart: string; // YYYY-MM-DD, always a Sunday
  status: AvailabilityStatus;
}

const AvailabilitySchema = new Schema<IAvailability>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'User',          required: true },
    businessId: { type: Schema.Types.ObjectId, ref: 'Business',      required: true },
    templateId: { type: Schema.Types.ObjectId, ref: 'ShiftTemplate', required: true },
    weekStart:  { type: String, required: true },
    status:     { type: String, enum: ['preferred', 'available', 'unavailable'], required: true },
  },
  { timestamps: true }
);

AvailabilitySchema.index({ employeeId: 1, templateId: 1, weekStart: 1 }, { unique: true });

export default mongoose.model<IAvailability>('Availability', AvailabilitySchema);
