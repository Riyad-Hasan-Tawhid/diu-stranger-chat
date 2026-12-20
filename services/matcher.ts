import { config } from '../server/config.js';
import { EVENTS } from '../lib/constants.js';
import { allSessions, getSession } from './sessionManager.js';
import { matchingQueue } from './matchingQueue.js';
import { createRoom } from './roomManager.js';
import { log } from '../utils/logger.js';
import type { ChatSession } from './types.js';
import type { ChatServer } from '../lib/socketTypes.js';

/**
 * Random matching.
 *
 * Node runs this synchronously on a single thread, so each call to `tryMatch`
 * is atomic: the check "both users are still waiting", the queue removal and
 * the state change to `chatting` happen with no other event interleaved. Two
 * simultaneous requests can therefore never grab the same partner, and no
 * session can end up in two rooms.
 */

function compatible(a: ChatSession, b: ChatSession): boolean {
  if (!a.connected || !b.connected) return false;
  if (a.id === b.id) return false; // never match with yourself
  if (a.state !== 'waiting' || b.state !== 'waiting') return false;
  if (!config.matching.allowSameIpMatch && a.ipHash === b.ipHash) return false;
  const now = Date.now();
  const sinceAB = a.recent.get(b.id);
  if (sinceAB && now - sinceAB < config.matching.rematchCooldownMs) return false;
  const sinceBA = b.recent.get(a.id);
  if (sinceBA && now - sinceBA < config.matching.rematchCooldownMs) return false;
  return true;
}

/** Uniform random choice among compatible waiting sessions (single-pass reservoir sampling). */
function pickRandomCandidate(session: ChatSession): ChatSession | null {
  let chosen: ChatSession | null = null;
  let seen = 0;
  for (const id of matchingQueue.ids()) {
    const other = getSession(id);
    if (!other || !compatible(session, other)) continue;
    seen += 1;
    if (Math.random() * seen < 1) chosen = other;
  }
  return chosen;
}

/** Put a session into the queue (idempotent) and try to pair it immediately. */
export function enqueueAndMatch(io: ChatServer, session: ChatSession): ChatSession | null {
  if (!session.connected) return null;
  if (session.state === 'chatting') return null;
  if (session.state !== 'waiting') {
    session.state = 'waiting';
    session.waitingSince = Date.now();
  }
  matchingQueue.add(session.id);
  return tryMatch(io, session);
}

export function tryMatch(io: ChatServer, session: ChatSession): ChatSession | null {
  if (!session.connected || session.state !== 'waiting' || !matchingQueue.has(session.id)) return null;
  const partner = pickRandomCandidate(session);
  if (!partner) return null;

  matchingQueue.remove(session.id);
  matchingQueue.remove(partner.id);
  const room = createRoom(io, session, partner);

  // The room id is deliberately not sent: clients never address rooms directly.
  io.to(session.id).emit(EVENTS.MATCHED, { at: Date.now() });
  io.to(partner.id).emit(EVENTS.MATCHED, { at: Date.now() });
  log.debug('match.created', { rooms: room ? 1 : 0, queue: matchingQueue.size() });
  return partner;
}

/** Periodic pass for users that were skipped because of cooldowns. */
export function sweepQueue(io: ChatServer): void {
  for (const id of matchingQueue.ids()) {
    const s = getSession(id);
    if (!s) {
      matchingQueue.remove(id);
      continue;
    }
    if (s.state === 'waiting') tryMatch(io, s);
    else matchingQueue.remove(id);
  }
}

export function waitingCount() {
  let n = 0;
  for (const s of allSessions()) if (s.connected && s.state === 'waiting') n += 1;
  return n;
}
