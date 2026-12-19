import { config } from '../server/config.js';
import { isDbReady } from '../lib/db.js';
import { Block } from '../models/Block.js';
import { log } from '../utils/logger.js';

/**
 * Temporary blocks keyed by hashed identifiers. Held in memory; mirrored to
 * MongoDB (with a TTL index) when configured so they survive restarts.
 */
import type { ChatSession } from './types.js';

const blocks = new Map<string, number>();

export function isBlocked(keys: string[]): { blocked: boolean; until: number } {
  const now = Date.now();
  let until = 0;
  for (const key of keys) {
    const exp = blocks.get(key);
    if (!exp) continue;
    if (exp <= now) {
      blocks.delete(key);
      continue;
    }
    until = Math.max(until, exp);
  }
  return until ? { blocked: true, until } : { blocked: false, until: 0 };
}

export async function blockKeys(keys: string[], durationMs: number, reason: string): Promise<number> {
  const expiresAt = Date.now() + durationMs;
  for (const key of keys) {
    blocks.set(key, Math.max(blocks.get(key) || 0, expiresAt));
  }
  log.info('block.created', { keys: keys.length, durationMs, reason });
  if (isDbReady()) {
    try {
      await Block.insertMany(keys.map((key) => ({ key, reason, expiresAt: new Date(expiresAt) })));
    } catch (err) {
      log.warn('block.persist_failed', { error: err instanceof Error ? err.message : String(err) });
    }
  }
  return expiresAt;
}

export async function loadPersistedBlocks() {
  if (!isDbReady()) return;
  try {
    const active = await Block.find({ expiresAt: { $gt: new Date() } }).lean();
    for (const b of active) {
      blocks.set(b.key, Math.max(blocks.get(b.key) || 0, b.expiresAt.getTime()));
    }
    log.info('block.loaded', { count: active.length });
  } catch (err) {
    log.warn('block.load_failed', { error: err instanceof Error ? err.message : String(err) });
  }
}

export function pruneBlocks() {
  const now = Date.now();
  for (const [k, exp] of blocks) if (exp <= now) blocks.delete(k);
}

/** Keys used to identify a client for blocking purposes. */
export function blockableKeys(session: ChatSession): string[] {
  return config.abuse.blockByIp ? session.identityKeys : session.identityKeys.slice(0, 1);
}
