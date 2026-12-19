import { config } from '../server/config.js';
import { EVENTS } from '../lib/constants.js';
import { blockKeys, blockableKeys } from './blockService.js';
import { log } from '../utils/logger.js';
import { createHash } from 'node:crypto';
import type { ChatSession, BucketName } from './types.js';
import type { ChatServer } from '../lib/socketTypes.js';

/**
 * Basic abuse prevention: every rate-limit violation adds a "strike" that decays.
 * Too many strikes in a short time => temporary block + disconnect.
 */
export async function registerStrike(io: ChatServer, session: ChatSession, kind: BucketName): Promise<boolean> {
  const now = Date.now();
  if (now - session.lastStrikeAt > config.abuse.strikeDecayMs) session.strikes = 0;
  session.strikes += 1;
  session.lastStrikeAt = now;

  if (session.strikes >= config.abuse.strikeThreshold) {
    const until = await blockKeys(blockableKeys(session), config.abuse.strikeBlockDurationMs, `strikes:${kind}`);
    log.warn('abuse.strike_block', { kind });
    io.to(session.id).emit(EVENTS.BLOCKED, { until, reason: 'rate_limit' });
    io.sockets.sockets.get(session.id)?.disconnect(true);
    return true;
  }
  return false;
}

/**
 * Detect repeated identical messages (copy-paste spam). Stores only short hashes,
 * never the message text, and only for a few seconds.
 */
export function isDuplicateSpam(session: ChatSession, text: string): boolean {
  const now = Date.now();
  const hash = createHash('sha1').update(text.toLowerCase()).digest('hex').slice(0, 12);
  const { duplicateWindowMs, duplicateMessageLimit } = config.limits;
  session.lastMessages = session.lastMessages.filter((m) => now - m.at < duplicateWindowMs);
  const same = session.lastMessages.filter((m) => m.hash === hash).length;
  session.lastMessages.push({ hash, at: now });
  if (session.lastMessages.length > 10) session.lastMessages.shift();
  return same + 1 > duplicateMessageLimit;
}
