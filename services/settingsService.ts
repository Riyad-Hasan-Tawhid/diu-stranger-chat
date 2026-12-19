import { isDbReady } from '../lib/db.js';
import { Setting } from '../models/Setting.js';
import { log } from '../utils/logger.js';
import type { PublicConfig } from '../lib/types.js';

/** Runtime settings editable without redeploying (`npm run settings`). */
interface RuntimeSettings {
  maintenanceMode: boolean;
  announcement: string;
}

let current: RuntimeSettings = { maintenanceMode: false, announcement: '' };

export function getPublicConfig(): PublicConfig {
  return { maintenance: !!current.maintenanceMode, announcement: String(current.announcement || '').slice(0, 300) };
}

export function isMaintenance() {
  return !!current.maintenanceMode;
}

/** Returns true if the public config changed. */
export async function refreshSettings() {
  if (!isDbReady()) return false;
  try {
    const rows = await Setting.find({ key: { $in: ['maintenanceMode', 'announcement'] } }).lean();
    const next = { ...current };
    for (const row of rows) {
      if (row.key === 'maintenanceMode') next.maintenanceMode = Boolean(row.value);
      if (row.key === 'announcement') next.announcement = String(row.value ?? '');
    }
    const changed = JSON.stringify(next) !== JSON.stringify(current);
    current = next;
    return changed;
  } catch (err) {
    log.warn('settings.refresh_failed', { error: err instanceof Error ? err.message : String(err) });
    return false;
  }
}
