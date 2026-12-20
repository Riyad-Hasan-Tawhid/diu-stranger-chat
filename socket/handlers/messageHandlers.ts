import { ERROR_CODES, EVENTS } from '../../lib/constants.js';
import { guarded } from '../guard.js';
import { sanitizeMessage } from '../../utils/validators.js';
import { isDuplicateSpam } from '../../services/abuseService.js';
import { getRoom } from '../../services/roomManager.js';
import type { ChatServer, ChatSocket } from '../../lib/socketTypes.js';

const MAX_REPLYABLE_MESSAGES = 500;

/**
 * Relays messages and keeps bounded room-local text for validated reply previews.
 */
export function registerMessageHandlers(io: ChatServer, socket: ChatSocket): void {
  guarded(io, socket, { event: EVENTS.MESSAGE, bucket: 'message' }, async (session, payload, ack) => {
    // The room comes from server state, never from the client.
    if (session.state !== 'chatting' || !session.roomId) {
      return ack({ ok: false, error: ERROR_CODES.NOT_IN_CHAT });
    }
    const room = getRoom(session.roomId);
    if (!room) return ack({ ok: false, error: ERROR_CODES.NOT_IN_CHAT });
    const message = payload && typeof payload === 'object'
      ? payload as { id?: unknown; text?: unknown; replyToId?: unknown }
      : undefined;
    if (typeof message?.id !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(message.id)) {
      return ack({ ok: false, error: ERROR_CODES.INVALID_MESSAGE });
    }
    if (message.replyToId !== undefined && (typeof message.replyToId !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(message.replyToId))) {
      return ack({ ok: false, error: ERROR_CODES.INVALID_MESSAGE });
    }
    if (room.messageOwners.has(message.id) || room.unsentMessageIds.has(message.id)) {
      return ack({ ok: false, error: ERROR_CODES.DUPLICATE_MESSAGE });
    }
    const result = sanitizeMessage(message.text);
    if (!result.ok) return ack({ ok: false, error: result.code });

    const replyToId = message.replyToId as string | undefined;
    const replyToOwner = replyToId ? room.messageOwners.get(replyToId) : undefined;
    const replyToText = replyToId ? room.messageTexts.get(replyToId) : undefined;
    if (replyToId && (!replyToOwner || replyToText === undefined)) {
      return ack({ ok: false, error: ERROR_CODES.MESSAGE_NOT_FOUND });
    }

    if (isDuplicateSpam(session, result.text)) {
      return ack({ ok: false, error: ERROR_CODES.DUPLICATE_MESSAGE });
    }

    session.lastActivity = Date.now();
    const ts = Date.now();
    room.messageOwners.set(message.id, session.id);
    room.messageTexts.set(message.id, result.text);
    while (room.messageTexts.size > MAX_REPLYABLE_MESSAGES) {
      const oldestId = room.messageTexts.keys().next().value;
      if (!oldestId) break;
      room.messageTexts.delete(oldestId);
    }
    session.sentMessageIds.add(message.id);
    if (session.sentMessageIds.size > 500) {
      const oldest = session.sentMessageIds.values().next().value;
      if (oldest) session.sentMessageIds.delete(oldest);
    }
    socket.to(session.roomId).emit(EVENTS.MESSAGE, {
      id: message.id,
      text: result.text,
      ts,
      ...(replyToId && replyToText !== undefined && replyToOwner
        ? { replyTo: { id: replyToId, text: replyToText, senderIsAuthor: replyToOwner === session.id } }
        : {}),
    });
    ack({ ok: true, ts });
  });

  guarded(io, socket, { event: EVENTS.MESSAGE_UNSEND, bucket: 'action', checkBlock: true }, async (session, payload, ack) => {
    if (session.state !== 'chatting' || !session.roomId) {
      return ack({ ok: false, error: ERROR_CODES.NOT_IN_CHAT });
    }
    const id = payload && typeof payload === 'object' ? (payload as { id?: unknown }).id : undefined;
    if (typeof id !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(id)) {
      return ack({ ok: false, error: ERROR_CODES.INVALID_MESSAGE });
    }
    const room = getRoom(session.roomId);
    if (!room || room.unsentMessageIds.has(id)) {
      return ack({ ok: false, error: ERROR_CODES.MESSAGE_NOT_FOUND });
    }
    const ownerId = room.messageOwners.get(id);
    if (!ownerId) return ack({ ok: false, error: ERROR_CODES.MESSAGE_NOT_FOUND });
    if (ownerId !== session.id) return ack({ ok: false, error: ERROR_CODES.NOT_MESSAGE_AUTHOR });

    room.messageOwners.delete(id);
    room.messageTexts.delete(id);
    room.unsentMessageIds.add(id);
    session.sentMessageIds.delete(id);
    io.to(room.id).emit(EVENTS.MESSAGE_UNSENT, { id });
    ack({ ok: true });
  });
}
