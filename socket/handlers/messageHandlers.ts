import { ERROR_CODES, EVENTS } from '../../lib/constants.js';
import { guarded } from '../guard.js';
import { sanitizeMessage } from '../../utils/validators.js';
import { isDuplicateSpam } from '../../services/abuseService.js';
import type { ChatServer, ChatSocket } from '../../lib/socketTypes.js';

/**
 * Relays a message to the partner. The text lives in memory only for the
 * duration of this call: it is not stored, queued, logged or mirrored anywhere.
 */
export function registerMessageHandlers(io: ChatServer, socket: ChatSocket): void {
  guarded(io, socket, { event: EVENTS.MESSAGE, bucket: 'message' }, async (session, payload, ack) => {
    // The room comes from server state, never from the client.
    if (session.state !== 'chatting' || !session.roomId) {
      return ack({ ok: false, error: ERROR_CODES.NOT_IN_CHAT });
    }
    const message = payload && typeof payload === 'object' ? payload as { id?: unknown; text?: unknown } : undefined;
    if (typeof message?.id !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(message.id)) {
      return ack({ ok: false, error: ERROR_CODES.INVALID_MESSAGE });
    }
    const result = sanitizeMessage(message.text);
    if (!result.ok) return ack({ ok: false, error: result.code });

    if (isDuplicateSpam(session, result.text)) {
      return ack({ ok: false, error: ERROR_CODES.DUPLICATE_MESSAGE });
    }

    session.lastActivity = Date.now();
    const ts = Date.now();
    session.sentMessageIds.add(message.id);
    if (session.sentMessageIds.size > 500) {
      const oldest = session.sentMessageIds.values().next().value;
      if (oldest) session.sentMessageIds.delete(oldest);
    }
    socket.to(session.roomId).emit(EVENTS.MESSAGE, { id: message.id, text: result.text, ts });
    ack({ ok: true, ts });
  });
}
