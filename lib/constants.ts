// Shared between client and server. Contains no secrets.

export const SITE_NAME = 'DIU Stranger Chat';

export const EVENTS = {
  // client -> server
  FIND: 'chat:find',
  NEXT: 'chat:next',
  STOP: 'chat:stop',
  MESSAGE: 'chat:message',
  MESSAGE_UNSEND: 'chat:message-unsend',
  SEEN: 'chat:seen',
  TYPING: 'chat:typing',
  REPORT: 'chat:report',
  GROUP_JOIN: 'group:join',
  GROUP_LEAVE: 'group:leave',
  GROUP_MESSAGE_SEND: 'group:message-send',
  GROUP_MESSAGE_UNSEND: 'group:message-unsend',
  // server -> client
  SEARCHING: 'chat:searching',
  MATCHED: 'chat:matched',
  PARTNER_LEFT: 'chat:partner-left',
  PARTNER_RECONNECTING: 'chat:partner-reconnecting',
  PARTNER_RESTORED: 'chat:partner-restored',
  STOPPED: 'chat:stopped',
  MESSAGE_UNSENT: 'chat:message-unsent',
  BLOCKED: 'chat:blocked',
  ERROR: 'chat:error',
  ONLINE: 'stats:online',
  CONFIG: 'app:config',
  GROUP_JOINED: 'group:joined',
  GROUP_PARTICIPANTS: 'group:participants',
  GROUP_SYSTEM: 'group:system',
  GROUP_MESSAGE: 'group:message',
  GROUP_MESSAGE_UNSENT: 'group:message-unsent',
} as const;

export const LIMITS = {
  MAX_MESSAGE_LENGTH: 1000,
  MAX_REPORT_DETAIL_LENGTH: 200,
};

export const GROUP_LIMITS = {
  MIN_PARTICIPANTS: 3,
  MAX_PARTICIPANTS: 5,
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
  MESSAGE_NOT_FOUND: 'MESSAGE_NOT_FOUND',
  NOT_MESSAGE_AUTHOR: 'NOT_MESSAGE_AUTHOR',
  NOT_IN_GROUP: 'NOT_IN_GROUP',
  GROUP_FULL: 'GROUP_FULL',
  GROUP_NOT_READY: 'GROUP_NOT_READY',
  BLOCKED: 'BLOCKED',
  MAINTENANCE: 'MAINTENANCE',
  NOTHING_TO_REPORT: 'NOTHING_TO_REPORT',
  ALREADY_REPORTED: 'ALREADY_REPORTED',
  INVALID_REPORT: 'INVALID_REPORT',
  INTERNAL: 'INTERNAL',
} as const;
