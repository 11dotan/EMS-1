import mongoose, { Schema, Document } from 'mongoose';

export interface IQrCode extends Document {
  businessId: mongoose.Types.ObjectId;
  token: string;
  isActive: boolean;
}

const QrCodeSchema = new Schema<IQrCode>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, unique: true },
    token: { type: String, required: true, unique: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model<IQrCode>('QrCode', QrCodeSchema);
