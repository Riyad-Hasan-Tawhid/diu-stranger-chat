// Usage: npm run settings -- maintenanceMode true
//        npm run settings -- announcement "Server restarts at 2am"
import mongoose from 'mongoose';
import { Setting } from '../models/Setting.js';

const [key, ...rest] = process.argv.slice(2);
if (!key || !['maintenanceMode', 'announcement'].includes(key) || !rest.length) {
  console.error('Usage: npm run settings -- <maintenanceMode|announcement> <value>');
  process.exit(1);
}
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is required');
  process.exit(1);
}
const raw = rest.join(' ');
const value = key === 'maintenanceMode' ? raw === 'true' : raw;
await mongoose.connect(process.env.MONGODB_URI);
await Setting.updateOne({ key }, { $set: { value } }, { upsert: true });
console.log(`${key} =`, value, '(applies within ~30s)');
await mongoose.disconnect();
