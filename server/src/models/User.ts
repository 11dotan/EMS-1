import mongoose, { Schema, Document } from 'mongoose';

export type UserRole = 'SYSTEM_OWNER' | 'BUSINESS_OWNER' | 'EMPLOYEE';

export interface IUser extends Document {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  businessId?: mongoose.Types.ObjectId;
  employeeRole?: string;
  phone?: string;
  pushToken?: string;
  hourlyRate?: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: [/^\S+@\S+\.\S+$/, 'Invalid email format'] },
    password: { type: String, required: true },
    role: { type: String, enum: ['SYSTEM_OWNER', 'BUSINESS_OWNER', 'EMPLOYEE'], required: true },
    businessId: { type: Schema.Types.ObjectId, ref: 'Business' },
    employeeRole: { type: String, trim: true },
    phone:      { type: String, trim: true },
    pushToken:  { type: String },
    hourlyRate: { type: Number, min: 0 },
    isActive:   { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model<IUser>('User', UserSchema);
