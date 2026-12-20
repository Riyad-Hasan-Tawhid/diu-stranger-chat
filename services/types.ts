import type { TokenBucket } from '../utils/tokenBucket.js';

export type SessionState = 'idle' | 'waiting' | 'chatting';
export type BucketName = 'message' | 'action' | 'typing' | 'report';

export interface ChatSession {
  id: string;
  ipHash: string;
  onlineKey: string;
  identityKeys: string[];
  connected: boolean;
  state: SessionState;
  roomId: string | null;
  partnerId: string | null;
  waitingSince: number;
  lastActivity: number;
  recent: Map<string, number>;
  lastPartner: { id: string; identityKeys: string[]; at: number } | null;
  reportedIds: Set<string>;
  strikes: number;
  lastStrikeAt: number;
  lastMessages: Array<{ hash: string; at: number }>;
  sentMessageIds: Set<string>;
  buckets: Record<BucketName, TokenBucket>;
}

export interface ChatRoom {
  id: string;
  members: [string, string];
  createdAt: number;
  messageOwners: Map<string, string>;
  messageTexts: Map<string, string>;
  unsentMessageIds: Set<string>;
}
