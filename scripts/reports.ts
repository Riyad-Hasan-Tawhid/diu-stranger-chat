// Usage: npm run reports  -> top reported identifiers (hashed) in the last 7 days
import mongoose from 'mongoose';
import { Report } from '../models/Report.js';

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is required');
  process.exit(1);
}
await mongoose.connect(process.env.MONGODB_URI);
const since = new Date(Date.now() - 7 * 24 * 3600 * 1000);
const rows = await Report.aggregate([
  { $match: { createdAt: { $gte: since } } },
  { $group: { _id: '$reportedKey', reports: { $sum: 1 }, reporters: { $addToSet: '$reporterKey' }, reasons: { $push: '$reason' } } },
  { $project: { reports: 1, distinctReporters: { $size: '$reporters' }, reasons: 1 } },
  { $sort: { distinctReporters: -1, reports: -1 } },
  { $limit: 25 },
]);
console.table(rows.map((r) => ({ key: r._id, reports: r.reports, distinctReporters: r.distinctReporters, reasons: [...new Set(r.reasons)].join(',') })));
await mongoose.disconnect();
