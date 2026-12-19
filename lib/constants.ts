// Shared between client and server. Contains no secrets.

export const SITE_NAME = 'DIU Stranger Chat';

export const EVENTS = {
  // client -> server
  FIND: 'chat:find',
  NEXT: 'chat:next',
  STOP: 'chat:stop',
  MESSAGE: 'chat:message',
  SEEN: 'chat:seen',
  TYPING: 'chat:typing',
  REPORT: 'chat:report',
  // server -> client
  SEARCHING: 'chat:searching',
  MATCHED: 'chat:matched',
  PARTNER_LEFT: 'chat:partner-left',
  STOPPED: 'chat:stopped',
  BLOCKED: 'chat:blocked',
  ERROR: 'chat:error',
  ONLINE: 'stats:online',
  CONFIG: 'app:config',
} as const;

export const LIMITS = {
  MAX_MESSAGE_LENGTH: 1000,
  MAX_REPORT_DETAIL_LENGTH: 200,
};

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'sexual_content', label: 'Sexual or explicit content' },
  { value: 'hate_speech', label: 'Hate speech' },
  { value: 'scam', label: 'Scam or phishing' },
  { value: 'other', label: 'Something else' },
] as const;

export const ERROR_CODES = {
  NOT_IN_CHAT: 'NOT_IN_CHAT',
  RATE_LIMITED: 'RATE_LIMITED',
  INVALID_MESSAGE: 'INVALID_MESSAGE',
  MESSAGE_TOO_LONG: 'MESSAGE_TOO_LONG',
  DUPLICATE_MESSAGE: 'DUPLICATE_MESSAGE',
  BLOCKED: 'BLOCKED',
  MAINTENANCE: 'MAINTENANCE',
  NOTHING_TO_REPORT: 'NOTHING_TO_REPORT',
  ALREADY_REPORTED: 'ALREADY_REPORTED',
  INVALID_REPORT: 'INVALID_REPORT',
  INTERNAL: 'INTERNAL',
} as const;
