import { config } from '../server/config.js';
import { isDbReady } from '../lib/db.js';
import { Report } from '../models/Report.js';
import { blockKeys } from './blockService.js';
import { log } from '../utils/logger.js';
import type { ChatSession } from './types.js';
import type { ReportReason } from '../lib/types.js';

/**
 * Reports contain no chat content. We record hashed ids, a category and an
 * optional short note. After N distinct reporters, the reported identity is
 * temporarily blocked.
 */
const tally = new Map<string, { reporters: Set<string>; firstAt: number }>();

interface ReportInput {
  reporterKey: string;
  reported: Pick<ChatSession, 'identityKeys'>;
  reason: ReportReason;
  detail: string;
}

export async function recordReport({ reporterKey, reported, reason, detail }: ReportInput): Promise<{ blockedUntil: number }> {
  const reportedKey = reported.identityKeys[0];
  const now = Date.now();

  let entry = tally.get(reportedKey);
  if (!entry || now - entry.firstAt > config.abuse.reportWindowMs) {
    entry = { reporters: new Set(), firstAt: now };
    tally.set(reportedKey, entry);
  }
  entry.reporters.add(reporterKey);

  if (isDbReady()) {
    try {
      await Report.create({ reportedKey, reporterKey, reason, detail });
    } catch (err) {
      log.warn('report.persist_failed', { error: err instanceof Error ? err.message : String(err) });
    }
  }

  let blockedUntil = 0;
  if (entry.reporters.size >= config.abuse.reportBlockThreshold) {
    const keys = config.abuse.blockByIp ? reported.identityKeys : reported.identityKeys.slice(0, 1);
    blockedUntil = await blockKeys(keys, config.abuse.blockDurationMs, 'reports');
    entry.reporters.clear();
  }
  log.info('report.received', { reason, distinctReporters: entry.reporters.size });
  return { blockedUntil };
}

export function pruneReports() {
  const now = Date.now();
  for (const [k, v] of tally) if (now - v.firstAt > config.abuse.reportWindowMs) tally.delete(k);
}
