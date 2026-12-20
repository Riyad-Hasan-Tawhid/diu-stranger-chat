import { config } from '../server/config.js';
import { TokenBucket } from '../utils/tokenBucket.js';
import type { ChatSession } from './types.js';

/**
 * In-memory registry of connected sessions (one per socket).
 * State machine: idle -> waiting -> chatting -> idle
 * Everything here is ephemeral and removed after the recovery grace period.
 */
const sessions = new Map<string, ChatSession>();
const connectionsPerIp = new Map<string, number>();

const L = config.limits;

interface CreateSessionInput {
  socketId: string;
  ipHash: string;
  onlineKey: string;
  identityKeys: string[];
}

export function createSession({ socketId, ipHash, onlineKey, identityKeys }: CreateSessionInput): ChatSession {
  const session: ChatSession = {
    id: socketId,
    ipHash,
    onlineKey,
    identityKeys, // hashed device id / ip used for blocking
    connected: true,
    state: 'idle', // 'idle' | 'waiting' | 'chatting'
    roomId: null,
    partnerId: null,
    waitingSince: 0,
    lastActivity: Date.now(),
    recent: new Map(), // partnerSessionId -> endedAt (rematch cooldown)
    lastPartner: null, // { identityKeys, id, at } for reports shortly after a chat ends
    reportedIds: new Set(),
    strikes: 0,
    lastStrikeAt: 0,
    lastMessages: [], // [{ hash, at }] short ring buffer for duplicate detection (hash only)
    sentMessageIds: new Set<string>(),
    buckets: {
      message: new TokenBucket(L.messageBucketCapacity, L.messageRefillPerSec),
      action: new TokenBucket(L.actionBucketCapacity, L.actionRefillPerSec),
      typing: new TokenBucket(L.typingBucketCapacity, L.typingRefillPerSec),
      report: new TokenBucket(L.reportBucketCapacity, L.reportRefillPerSec),
    },
  };
  sessions.set(socketId, session);
  connectionsPerIp.set(ipHash, (connectionsPerIp.get(ipHash) || 0) + 1);
  return session;
}

export function resumeSession(socketId: string, ipHash: string, onlineKey: string, identityKeys: string[]): ChatSession | undefined {
  const session = sessions.get(socketId);
  if (!session || session.connected) return undefined;
  if (session.ipHash !== ipHash) {
    const previousCount = (connectionsPerIp.get(session.ipHash) || 1) - 1;
    if (previousCount <= 0) connectionsPerIp.delete(session.ipHash);
    else connectionsPerIp.set(session.ipHash, previousCount);
    connectionsPerIp.set(ipHash, (connectionsPerIp.get(ipHash) || 0) + 1);
  }
  session.ipHash = ipHash;
  session.onlineKey = onlineKey;
  session.identityKeys = identityKeys;
  session.connected = true;
  return session;
}

export function suspendSession(socketId: string): ChatSession | undefined {
  const session = sessions.get(socketId);
  if (session) session.connected = false;
  return session;
}

export function getSession(id: string): ChatSession | undefined {
  return sessions.get(id);
}

export function removeSession(id: string): ChatSession | null {
  const s = sessions.get(id);
  if (!s) return null;
  sessions.delete(id);
  const n = (connectionsPerIp.get(s.ipHash) || 1) - 1;
  if (n <= 0) connectionsPerIp.delete(s.ipHash);
  else connectionsPerIp.set(s.ipHash, n);
  return s;
}

export function ipConnectionCount(ipHash: string): number {
  return connectionsPerIp.get(ipHash) || 0;
}

export function sessionCount() {
  return sessions.size;
}

export function onlineCount(): number {
  return new Set([...sessions.values()]
    .filter((session) => session.connected)
    .map((session) => session.onlineKey)).size;
}

export function allSessions(): IterableIterator<ChatSession> {
  return sessions.values();
}
