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
}

export interface TypingPayload {
  isTyping: boolean;
}

export interface ReportPayload {
  reason: ReportReason;
  detail?: string;
}

export interface ServerToClientEvents {
  'chat:searching': (payload: Record<string, never>) => void;
  'chat:matched': (payload: { at: number }) => void;
  'chat:partner-left': (payload: { reason: string }) => void;
  'chat:stopped': (payload: { reason: 'stopped' | 'timeout' }) => void;
  'chat:blocked': (payload: { until: number; reason: string }) => void;
  'chat:error': (payload: { code: string; retryAfterMs?: number }) => void;
  'chat:message': (payload: { id: string; text: string; ts: number }) => void;
  'chat:seen': (payload: { id: string }) => void;
  'chat:typing': (payload: TypingPayload) => void;
  'stats:online': (payload: { count: number }) => void;
  'app:config': (payload: PublicConfig) => void;
}

export interface ClientToServerEvents {
  'chat:find': (ack?: (response: ActionAck) => void) => void;
  'chat:next': (ack?: (response: ActionAck) => void) => void;
  'chat:stop': (ack?: (response: ActionAck) => void) => void;
  'chat:message': (payload: MessagePayload, ack?: (response: MessageAck) => void) => void;
  'chat:seen': (payload: { id: string }) => void;
  'chat:typing': (payload: TypingPayload, ack?: (response: ActionAck) => void) => void;
  'chat:report': (payload: ReportPayload, ack?: (response: ReportResult) => void) => void;
}

export interface SocketData {
  ipHash?: string;
  onlineKey?: string;
  identityKeys?: string[];
}

export type ChatServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
export type ChatSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
