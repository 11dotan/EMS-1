import mongoose, { Schema, Document } from 'mongoose';

export interface ISchedule extends Document {
  employeeId: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  templateId?: mongoose.Types.ObjectId;
  startTime: string;
  endTime: string;
  role?: string;
  date: string;
  createdAt: Date;
  updatedAt: Date;
}

const ScheduleSchema = new Schema<ISchedule>(
  {
    employeeId:  { type: Schema.Types.ObjectId, ref: 'User',          required: true },
    businessId:  { type: Schema.Types.ObjectId, ref: 'Business',      required: true },
    templateId:  { type: Schema.Types.ObjectId, ref: 'ShiftTemplate'  },
    startTime:   { type: String, required: true },
    endTime:     { type: String, required: true },
    role:        { type: String },
    date:        { type: String, required: true },
  },
  { timestamps: true }
);

export default mongoose.model<ISchedule>('Schedule', ScheduleSchema);
