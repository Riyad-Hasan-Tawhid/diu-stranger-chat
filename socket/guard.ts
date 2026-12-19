import { ERROR_CODES, EVENTS } from '../lib/constants.js';
import { getSession } from '../services/sessionManager.js';
import { registerStrike } from '../services/abuseService.js';
import { isBlocked } from '../services/blockService.js';
import { log } from '../utils/logger.js';
import type { ChatSession, BucketName } from '../services/types.js';
import type { ServerAck, ChatServer, ChatSocket, ClientToServerEvents } from '../lib/socketTypes.js';

interface GuardOptions {
  event: keyof ClientToServerEvents;
  bucket: BucketName;
  checkBlock?: boolean;
}

type GuardedHandler = (session: ChatSession, payload: unknown, ack: (response: ServerAck) => void) => void | Promise<void>;

/**
 * Wraps a socket event handler with:
 *  - session lookup (server is the source of truth, never the client)
 *  - per-session token-bucket rate limiting + strike tracking
 *  - optional block check
 *  - error handling that never leaks internals and never logs payloads
 *
 * `handler(session, payload, ack)` receives a validated session.
 */
export function guarded(io: ChatServer, socket: ChatSocket, { event, bucket, checkBlock = false }: GuardOptions, handler: GuardedHandler): void {
  const listener = async (payload?: unknown, maybeAck?: (response: ServerAck) => void) => {
    const ack = (typeof payload === 'function' ? payload : maybeAck) as ((response: ServerAck) => void) | undefined || (() => {});
    const eventPayload = typeof payload === 'function' ? undefined : payload;
    try {
      const session = getSession(socket.id);
      if (!session) return ack({ ok: false, error: ERROR_CODES.INTERNAL });

      const rl = session.buckets[bucket].take();
      if (!rl.ok) {
        ack({ ok: false, error: ERROR_CODES.RATE_LIMITED, retryAfterMs: rl.retryAfterMs });
        socket.emit(EVENTS.ERROR, { code: ERROR_CODES.RATE_LIMITED, retryAfterMs: rl.retryAfterMs });
        await registerStrike(io, session, bucket);
        return;
      }

      if (checkBlock) {
        const b = isBlocked(session.identityKeys);
        if (b.blocked) {
          socket.emit(EVENTS.BLOCKED, { until: b.until, reason: 'blocked' });
          return ack({ ok: false, error: ERROR_CODES.BLOCKED });
        }
      }

      await handler(session, eventPayload, ack);
    } catch (err) {
      // Log the error only: never the payload (it may contain message text).
      log.error('socket.handler_error', { event, error: err instanceof Error ? err.message : String(err) });
      try {
        ack({ ok: false, error: ERROR_CODES.INTERNAL });
        socket.emit(EVENTS.ERROR, { code: ERROR_CODES.INTERNAL });
      } catch {
        /* socket already gone */
      }
    }
  };
  socket.on(event, listener);
}
