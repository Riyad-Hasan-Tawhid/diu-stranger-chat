import mongoose from 'mongoose';

interface BlockRecord {
  key: string;
  reason: string;
  expiresAt: Date;
  createdAt?: Date;
}

// Temporary block on a hashed identifier. Auto-deleted by MongoDB when expired.
const BlockSchema = new mongoose.Schema<BlockRecord>(
  {
    key: { type: String, required: true, index: true },
    reason: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
BlockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Block =
  (mongoose.models.Block as mongoose.Model<BlockRecord> | undefined) ??
  mongoose.model<BlockRecord>('Block', BlockSchema);
