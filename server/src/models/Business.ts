import mongoose, { Schema, Document } from 'mongoose';

export interface IWorkingHours {
  open: string;
  close: string;
}

export interface IBusiness extends Document {
  name: string;
  ownerId: mongoose.Types.ObjectId;
  address?: string;
  workingHours?: IWorkingHours;
  workWeekDays: 5 | 6;
  standardDayHours: number;
  createdAt: Date;
  updatedAt: Date;
}

const BusinessSchema = new Schema<IBusiness>(
  {
    name: { type: String, required: true, trim: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    address: { type: String, trim: true },
    workingHours: {
      open:  { type: String },
      close: { type: String },
    },
    workWeekDays:     { type: Number, enum: [5, 6], default: 6 },
    standardDayHours: { type: Number, default: 8, min: 1, max: 16 },
  },
  { timestamps: true }
);

export default mongoose.model<IBusiness>('Business', BusinessSchema);
