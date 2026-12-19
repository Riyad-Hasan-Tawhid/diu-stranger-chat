import { EVENTS } from '../lib/constants.js';
import { leaveRoom } from './roomManager.js';
import { matchingQueue } from './matchingQueue.js';
import { enqueueAndMatch } from './matcher.js';
import { getSession } from './sessionManager.js';
import type { ChatSession } from './types.js';
import type { ChatServer } from '../lib/socketTypes.js';

/**
 * High-level chat lifecycle operations shared by socket handlers and the
 * cleanup job. All state transitions go through here so rooms and the queue
 * can never get out of sync.
 */

/** End the active room (if any) and tell the other participant. Returns the former partner. */
export function endActiveChat(io: ChatServer, session: ChatSession, reason: string): ChatSession | null {
  if (session.state !== 'chatting') return null;
  const partner = leaveRoom(io, session);
  if (partner) io.to(partner.id).emit(EVENTS.PARTNER_LEFT, { reason });
  return partner;
}

/** Remove a session from queue/room and make it idle. Safe to call repeatedly. */
export function makeIdle(io: ChatServer, session: ChatSession, reason: string): void {
  matchingQueue.remove(session.id);
  endActiveChat(io, session, reason);
  session.state = 'idle';
  session.waitingSince = 0;
}

/** Leave the previous chat (if any) and start looking for a new stranger. */
export function startSearching(io: ChatServer, session: ChatSession, reason = 'next'): void {
  if (session.state === 'chatting') endActiveChat(io, session, reason);
  if (session.state === 'waiting') {
    // Already searching: idempotent, never double-queue.
    io.to(session.id).emit(EVENTS.SEARCHING, {});
    return;
  }
  io.to(session.id).emit(EVENTS.SEARCHING, {});
  enqueueAndMatch(io, session);
}

export function partnerOf(session: ChatSession): ChatSession | null {
  return session.partnerId ? getSession(session.partnerId) || null : null;
}
