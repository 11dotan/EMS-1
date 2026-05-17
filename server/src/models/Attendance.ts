import mongoose, { Schema, Document } from 'mongoose';

export type AttendanceStatus = 'active' | 'completed';

export interface ISession {
  clockIn: Date;
  clockOut?: Date;
  minutes?: number;
}

export interface IAttendance extends Document {
  employeeId: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  date: string;
  sessions: ISession[];
  totalMinutes: number;
  status: AttendanceStatus;
  createdAt: Date;
  updatedAt: Date;
}

const SessionSchema = new Schema<ISession>(
  {
    clockIn:  { type: Date, required: true },
    clockOut: { type: Date },
    minutes:  { type: Number },
  },
  { _id: false }
);

const AttendanceSchema = new Schema<IAttendance>(
  {
    employeeId:   { type: Schema.Types.ObjectId, ref: 'User', required: true },
    businessId:   { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    date:         { type: String, required: true },
    sessions:     { type: [SessionSchema], default: [] },
    totalMinutes: { type: Number, default: 0 },
    status:       { type: String, enum: ['active', 'completed'], default: 'active' },
  },
  { timestamps: true }
);

export default mongoose.model<IAttendance>('Attendance', AttendanceSchema);
