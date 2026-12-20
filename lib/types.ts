import type { REPORT_REASONS } from './constants.js';

export type ChatStatus =
  | 'idle'
  | 'searching'
  | 'connected'
  | 'partner_left'
  | 'partner_reconnecting'
  | 'reconnecting'
  | 'ended';

export type EndReason = 'stopped' | 'timeout' | 'connection_lost' | 'blocked' | null;
export type MessageState = 'sending' | 'sent' | 'seen' | 'failed';
export type ReportReason = (typeof REPORT_REASONS)[number]['value'];

export interface MessageReply {
  id: string;
  text: string;
  from: 'me' | 'stranger';
  strangerId?: string;
}

export interface ChatMessage {
  id: string;
  from: 'me' | 'stranger';
  text: string;
  ts: number;
  replyTo?: MessageReply;
  strangerId?: string;
  system?: boolean;
  state?: MessageState;
}

export interface Notice {
  id: number;
  text: string;
  tone: 'info' | 'warn';
}

export interface PublicConfig {
  maintenance: boolean;
  announcement: string;
}

export interface ReportResult {
  ok: boolean;
  error?: string;
}
