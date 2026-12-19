import mongoose from 'mongoose';

interface SettingRecord {
  key: string;
  value: unknown;
  updatedAt?: Date;
}

// Key/value application settings (e.g. maintenanceMode, announcement).
const SettingSchema = new mongoose.Schema<SettingRecord>(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

export const Setting =
  (mongoose.models.Setting as mongoose.Model<SettingRecord> | undefined) ??
  mongoose.model<SettingRecord>('Setting', SettingSchema);
