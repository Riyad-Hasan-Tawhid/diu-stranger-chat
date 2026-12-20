import { randomUUID } from 'node:crypto';
import { config } from '../server/config.js';
import { getSession } from './sessionManager.js';
import type { ChatSession, ChatRoom } from './types.js';
import type { ChatServer } from '../lib/socketTypes.js';

/**
 * Private chat rooms retain bounded in-memory message text for reply previews.
 * Room data is discarded when the conversation ends.
 */
const rooms = new Map<string, ChatRoom>();

export function createRoom(io: ChatServer, a: ChatSession, b: ChatSession): ChatRoom {
  const id = randomUUID();
  rooms.set(id, {
    id,
    members: [a.id, b.id],
    createdAt: Date.now(),
    messageOwners: new Map(),
    messageTexts: new Map(),
    unsentMessageIds: new Set(),
  });

  for (const [self, other] of [[a, b], [b, a]]) {
    self.state = 'chatting';
    self.roomId = id;
    self.partnerId = other.id;
    self.waitingSince = 0;
    self.lastActivity = Date.now();
    self.lastMessages = [];
    self.sentMessageIds.clear();
    io.sockets.sockets.get(self.id)?.join(id);
  }
  const room = rooms.get(id);
  if (!room) throw new Error('Room creation failed');
  return room;
}

/**
 * Destroy the room `session` is in. Both members become `idle`, leave the
 * socket.io room, and remember each other for the rematch cooldown and reports.
 * Returns the partner session (or null). Callers decide what to emit.
 */
export function leaveRoom(io: ChatServer, session: ChatSession): ChatSession | null {
  const roomId = session.roomId;
  if (!roomId) return null;
  const room = rooms.get(roomId);
  rooms.delete(roomId);

  const now = Date.now();
  let partner = null;
  if (room) {
    const partnerId = room.members.find((m) => m !== session.id);
    partner = partnerId ? getSession(partnerId) || null : null;
  }

  resetMember(io, session, roomId, partner, now);
  if (partner && partner.roomId === roomId) resetMember(io, partner, roomId, session, now);
  return partner;
}

function resetMember(io: ChatServer, member: ChatSession, roomId: string, other: ChatSession | null, now: number): void {
  member.state = 'idle';
  member.roomId = null;
  member.partnerId = null;
  member.lastMessages = [];
  if (other) {
    member.recent.set(other.id, now);
    member.lastPartner = { id: other.id, identityKeys: other.identityKeys, at: now };
  }
  pruneRecent(member, now);
  io.sockets.sockets.get(member.id)?.leave(roomId);
}

function pruneRecent(session: ChatSession, now: number): void {
  for (const [id, at] of session.recent) {
    if (now - at > config.matching.rematchCooldownMs) session.recent.delete(id);
  }
}

export function roomCount() {
  return rooms.size;
}

export function allRooms(): IterableIterator<ChatRoom> {
  return rooms.values();
}

export function getRoom(id: string): ChatRoom | undefined {
  return rooms.get(id);
}
