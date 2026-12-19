import mongoose from 'mongoose';

interface ReportRecord {
  reportedKey: string;
  reporterKey: string;
  reason: string;
  detail: string;
  createdAt: Date;
}

/**
 * A report holds NO message content (the platform never stores any).
 * Only hashed identifiers, a category and an optional short note written by the reporter.
 */
const ReportSchema = new mongoose.Schema<ReportRecord>(
  {
    reportedKey: { type: String, required: true, index: true },
    reporterKey: { type: String, required: true },
    reason: { type: String, required: true },
    detail: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);
// Keep moderation records for 30 days only.
ReportSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

export const Report =
  (mongoose.models.Report as mongoose.Model<ReportRecord> | undefined) ??
  mongoose.model<ReportRecord>('Report', ReportSchema);
