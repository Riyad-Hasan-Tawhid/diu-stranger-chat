import mongoose from 'mongoose';
import { config } from '../server/config.js';
import { log } from '../utils/logger.js';

let ready = false;

/** MongoDB is optional: used only for reports, temporary blocks and app settings. */
export async function connectDb() {
  if (!config.mongoUri) {
    log.info('db.disabled', { reason: 'MONGODB_URI not set; running fully in memory' });
    return false;
  }
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
    ready = true;
    log.info('db.connected');
  } catch (err) {
    ready = false;
    log.error('db.connect_failed', { error: err instanceof Error ? err.message : String(err) });
  }
  return ready;
}

export function isDbReady() {
  return ready && mongoose.connection.readyState === 1;
}

export async function closeDb() {
  if (ready) await mongoose.disconnect();
  ready = false;
}
