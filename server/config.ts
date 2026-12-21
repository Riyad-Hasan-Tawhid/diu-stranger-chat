import { randomBytes } from 'node:crypto';

const num = (value: string | undefined, fallback: number): number => {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const bool = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};
const list = (value: string | undefined): string[] =>
  (value || '')
    .split(',')
    .map((s: string) => s.trim())
    .filter(Boolean);

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

let ipHashSecret = process.env.IP_HASH_SECRET;
let ipHashSecretIsEphemeral = false;
if (!ipHashSecret || ipHashSecret.length < 16) {
  // Random per-boot secret: hashed identifiers cannot be correlated across restarts.
  ipHashSecret = randomBytes(32).toString('hex');
  ipHashSecretIsEphemeral = true;
}

export const config = {
  nodeEnv,
  isProd,
  hostname: process.env.HOSTNAME_BIND || '0.0.0.0',
  port: num(process.env.PORT, 3000),

  // Origins allowed to open a socket (comma separated). Empty = same-origin only.
  allowedOrigins: list(process.env.ALLOWED_ORIGINS),
  // Set true only when running behind a trusted reverse proxy (nginx, Cloudflare, ...).
  trustProxy: bool(process.env.TRUST_PROXY, false),

  ipHashSecret,
  ipHashSecretIsEphemeral,

  mongoUri: process.env.MONGODB_URI || '',

  limits: {
    maxConnectionsPerIp: num(process.env.MAX_CONNECTIONS_PER_IP, 10),
    maxPayloadBytes: num(process.env.MAX_PAYLOAD_BYTES, 8 * 1024),
    messageBucketCapacity: num(process.env.MSG_BUCKET_CAPACITY, 5),
    messageRefillPerSec: num(process.env.MSG_REFILL_PER_SEC, 1.5),
    actionBucketCapacity: num(process.env.ACTION_BUCKET_CAPACITY, 6),
    actionRefillPerSec: num(process.env.ACTION_REFILL_PER_SEC, 0.7),
    typingBucketCapacity: num(process.env.TYPING_BUCKET_CAPACITY, 10),
    typingRefillPerSec: num(process.env.TYPING_REFILL_PER_SEC, 5),
    reportBucketCapacity: num(process.env.REPORT_BUCKET_CAPACITY, 3),
    reportRefillPerSec: num(process.env.REPORT_REFILL_PER_SEC, 1 / 300),
    duplicateMessageLimit: num(process.env.DUPLICATE_MESSAGE_LIMIT, 3),
    duplicateWindowMs: num(process.env.DUPLICATE_WINDOW_MS, 15_000),
  },

  matching: {
    // Do not re-pair two people who just talked.
    rematchCooldownMs: num(process.env.REMATCH_COOLDOWN_MS, 60_000),
    allowSameIpMatch: bool(process.env.ALLOW_SAME_IP_MATCH, true),
    sweepIntervalMs: num(process.env.SWEEP_INTERVAL_MS, 5_000),
  },

  sessions: {
    queueTimeoutMs: num(process.env.QUEUE_TIMEOUT_MS, 10 * 60_000),
    chatIdleTimeoutMs: num(process.env.CHAT_IDLE_TIMEOUT_MS, 20 * 60_000),
    socketRecoveryGraceMs: num(process.env.SOCKET_RECOVERY_GRACE_MS, 5 * 60_000),
  },

  abuse: {
    // Rate-limit violations (decaying) before a temporary block.
    strikeThreshold: num(process.env.STRIKE_THRESHOLD, 8),
    strikeDecayMs: num(process.env.STRIKE_DECAY_MS, 60_000),
    // Distinct reporters within the window before an automatic temporary block.
    reportBlockThreshold: num(process.env.REPORT_BLOCK_THRESHOLD, 3),
    reportWindowMs: num(process.env.REPORT_WINDOW_MS, 24 * 60 * 60_000),
    blockDurationMs: num(process.env.BLOCK_DURATION_MS, 30 * 60_000),
    strikeBlockDurationMs: num(process.env.STRIKE_BLOCK_DURATION_MS, 5 * 60_000),
    // Block by hashed IP too. Off by default: many students share one campus NAT address.
    blockByIp: bool(process.env.BLOCK_BY_IP, false),
    reportableWindowMs: num(process.env.REPORTABLE_WINDOW_MS, 5 * 60_000),
  },
};
