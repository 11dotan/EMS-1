import mongoose, { Schema, Document } from 'mongoose';

export interface IShiftTemplate extends Document {
  businessId: mongoose.Types.ObjectId;
  dayOfWeek: number; // 0 = Sunday … 6 = Saturday
  name: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

const ShiftTemplateSchema = new Schema<IShiftTemplate>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    dayOfWeek:  { type: Number, required: true, min: 0, max: 6 },
    name:       { type: String, required: true, trim: true },
    startTime:  { type: String, required: true },
    endTime:    { type: String, required: true },
    isActive:   { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model<IShiftTemplate>('ShiftTemplate', ShiftTemplateSchema);
