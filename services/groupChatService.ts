import { randomUUID } from 'node:crypto';
import { EVENTS, GROUP_LIMITS } from '../lib/constants.js';
import type { ChatServer } from '../lib/socketTypes.js';
import type { ChatSession } from './types.js';

const GROUP_ROOM = 'public-group-chat';
const MAX_REPORTABLE_MESSAGES = 500;

interface GroupParticipant {
  socketId: string;
  strangerId: string;
  identityKeys: string[];
}

interface GroupMessageRecord {
  senderSocketId: string;
  strangerId: string;
  identityKeys: string[];
  text: string;
}

const participants = new Map<string, GroupParticipant>();
const messages = new Map<string, GroupMessageRecord>();
let nextStrangerNumber = 1;

function participantList() {
  return [...participants.values()].map(({ strangerId }) => ({ strangerId }));
}

export function getGroupParticipants() {
  return participantList();
}

export function joinGroup(io: ChatServer, session: ChatSession): string | null {
  const existing = participants.get(session.id);
  if (existing) {
    io.to(session.id).emit(EVENTS.GROUP_JOINED, { strangerId: existing.strangerId });
    io.to(session.id).emit(EVENTS.GROUP_PARTICIPANTS, { participants: participantList() });
    return existing.strangerId;
  }
  if (participants.size >= GROUP_LIMITS.MAX_PARTICIPANTS) return null;

  const strangerId = `S${nextStrangerNumber++}`;
  participants.set(session.id, { socketId: session.id, strangerId, identityKeys: session.identityKeys });
  io.sockets.sockets.get(session.id)?.join(GROUP_ROOM);
  io.to(session.id).emit(EVENTS.GROUP_JOINED, { strangerId });
  io.emit(EVENTS.GROUP_PARTICIPANTS, { participants: participantList() });
  io.to(GROUP_ROOM).emit(EVENTS.GROUP_SYSTEM, {
    id: randomUUID(),
    text: `${strangerId} joined the group`,
    ts: Date.now(),
  });
  return strangerId;
}

export function leaveGroup(io: ChatServer, socketId: string): boolean {
  const participant = participants.get(socketId);
  if (!participant) return false;

  participants.delete(socketId);
  io.sockets.sockets.get(socketId)?.leave(GROUP_ROOM);
  io.emit(EVENTS.GROUP_PARTICIPANTS, { participants: participantList() });
  io.to(GROUP_ROOM).emit(EVENTS.GROUP_SYSTEM, {
    id: randomUUID(),
    text: `${participant.strangerId} left the group`,
    ts: Date.now(),
  });
  return true;
}

export function sendGroupMessage(
  io: ChatServer,
  session: ChatSession,
  text: string,
  replyToId?: string
): { id: string; ts: number } | null {
  const participant = participants.get(session.id);
  if (!participant) return null;
  if (participants.size < GROUP_LIMITS.MIN_PARTICIPANTS) return null;

  const replyTo = replyToId ? messages.get(replyToId) : undefined;
  if (replyToId && !replyTo) return null;

  const id = randomUUID();
  const ts = Date.now();
  messages.set(id, {
    senderSocketId: session.id,
    strangerId: participant.strangerId,
    identityKeys: session.identityKeys,
    text,
  });
  while (messages.size > MAX_REPORTABLE_MESSAGES) {
    const oldestId = messages.keys().next().value;
    if (!oldestId) break;
    messages.delete(oldestId);
  }
  io.to(GROUP_ROOM).emit(EVENTS.GROUP_MESSAGE, {
    id,
    strangerId: participant.strangerId,
    text,
    ts,
    ...(replyTo && replyToId
      ? { replyTo: { id: replyToId, text: replyTo.text, strangerId: replyTo.strangerId } }
      : {}),
  });
  return { id, ts };
}

export function unsendGroupMessage(io: ChatServer, socketId: string, id: string): 'ok' | 'not-found' | 'not-author' {
  const message = messages.get(id);
  if (!message) return 'not-found';
  if (message.senderSocketId !== socketId) return 'not-author';

  messages.delete(id);
  io.to(GROUP_ROOM).emit(EVENTS.GROUP_MESSAGE_UNSENT, { id });
  return 'ok';
}

export function getGroupMessageAuthor(id: string): GroupMessageRecord | undefined {
  return messages.get(id);
}

export function isGroupParticipant(socketId: string): boolean {
  return participants.has(socketId);
}

export function groupParticipantCount(): number {
  return participants.size;
}

export function groupMessageRecordCount(): number {
  return messages.size;
}
