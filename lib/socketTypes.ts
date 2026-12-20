import type { Server, Socket } from 'socket.io';
import type { ReportReason, PublicConfig, ReportResult } from './types.js';

export interface ActionAck {
  ok: boolean;
  error?: string;
  retryAfterMs?: number;
}

export interface ServerAck extends ActionAck {
  ts?: number;
}

export interface MessageAck extends ActionAck {
  ts?: number;
}

export interface MessagePayload {
  id: string;
  text: string;
  replyToId?: string;
}

export interface PrivateReplyPayload {
  id: string;
  text: string;
  senderIsAuthor: boolean;
}

export interface TypingPayload {
  isTyping: boolean;
}

export interface ReportPayload {
  reason: ReportReason;
  detail?: string;
  messageId?: string;
}

export interface GroupParticipant {
  strangerId: string;
}

export interface GroupMessagePayload {
  id: string;
  strangerId: string;
  text: string;
  ts: number;
  replyTo?: {
    id: string;
    text: string;
    strangerId: string;
  };
}

export interface ServerToClientEvents {
  'chat:searching': (payload: Record<string, never>) => void;
  'chat:matched': (payload: { at: number }) => void;
  'chat:partner-left': (payload: { reason: string }) => void;
  'chat:partner-reconnecting': () => void;
  'chat:partner-restored': () => void;
  'chat:stopped': (payload: { reason: 'stopped' | 'timeout' }) => void;
  'chat:blocked': (payload: { until: number; reason: string }) => void;
  'chat:error': (payload: { code: string; retryAfterMs?: number }) => void;
  'chat:message': (payload: { id: string; text: string; ts: number; replyTo?: PrivateReplyPayload }) => void;
  'chat:message-unsent': (payload: { id: string }) => void;
  'chat:seen': (payload: { id: string }) => void;
  'chat:typing': (payload: TypingPayload) => void;
  'stats:online': (payload: { count: number }) => void;
  'app:config': (payload: PublicConfig) => void;
  'group:joined': (payload: { strangerId: string }) => void;
  'group:participants': (payload: { participants: GroupParticipant[] }) => void;
  'group:system': (payload: { id: string; text: string; ts: number }) => void;
  'group:message': (payload: GroupMessagePayload) => void;
  'group:message-unsent': (payload: { id: string }) => void;
}

export interface ClientToServerEvents {
  'chat:find': (ack?: (response: ActionAck) => void) => void;
  'chat:next': (ack?: (response: ActionAck) => void) => void;
  'chat:stop': (ack?: (response: ActionAck) => void) => void;
  'chat:message': (payload: MessagePayload, ack?: (response: MessageAck) => void) => void;
  'chat:message-unsend': (payload: { id: string }, ack?: (response: ActionAck) => void) => void;
  'chat:seen': (payload: { id: string }) => void;
  'chat:typing': (payload: TypingPayload, ack?: (response: ActionAck) => void) => void;
  'chat:report': (payload: ReportPayload, ack?: (response: ReportResult) => void) => void;
  'group:join': (ack?: (response: ActionAck) => void) => void;
  'group:leave': (ack?: (response: ActionAck) => void) => void;
  'group:message-send': (payload: { text: string; replyToId?: string }, ack?: (response: MessageAck) => void) => void;
  'group:message-unsend': (payload: { id: string }, ack?: (response: ActionAck) => void) => void;
}

export interface SocketData {
  ipHash?: string;
  onlineKey?: string;
  identityKeys?: string[];
}

export type ChatServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
export type ChatSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
