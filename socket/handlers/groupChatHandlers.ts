import { ERROR_CODES, EVENTS, GROUP_LIMITS } from '../../lib/constants.js';
import { guarded } from '../guard.js';
import { isDuplicateSpam } from '../../services/abuseService.js';
import { groupParticipantCount, isGroupParticipant, joinGroup, leaveGroup, sendGroupMessage, unsendGroupMessage } from '../../services/groupChatService.js';
import { sanitizeMessage } from '../../utils/validators.js';
import type { ChatServer, ChatSocket } from '../../lib/socketTypes.js';

export function registerGroupChatHandlers(io: ChatServer, socket: ChatSocket): void {
  guarded(io, socket, { event: EVENTS.GROUP_JOIN, bucket: 'action', checkBlock: true }, (session, _payload, ack) => {
    const strangerId = joinGroup(io, session);
    if (!strangerId) return ack({ ok: false, error: ERROR_CODES.GROUP_FULL });
    ack({ ok: true });
  });

  guarded(io, socket, { event: EVENTS.GROUP_LEAVE, bucket: 'action' }, (session, _payload, ack) => {
    leaveGroup(io, session.id);
    ack({ ok: true });
  });

  guarded(io, socket, { event: EVENTS.GROUP_MESSAGE_SEND, bucket: 'message', checkBlock: true }, (session, payload, ack) => {
    const message = payload && typeof payload === 'object'
      ? payload as { text?: unknown; replyToId?: unknown }
      : undefined;
    const result = message
      ? sanitizeMessage(message.text)
      : { ok: false as const, code: ERROR_CODES.INVALID_MESSAGE };
    if (!result.ok) return ack({ ok: false, error: result.code });
    if (message?.replyToId !== undefined && (typeof message.replyToId !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(message.replyToId))) {
      return ack({ ok: false, error: ERROR_CODES.INVALID_MESSAGE });
    }
    if (isDuplicateSpam(session, result.text)) {
      return ack({ ok: false, error: ERROR_CODES.DUPLICATE_MESSAGE });
    }
    if (!isGroupParticipant(session.id)) {
      return ack({ ok: false, error: ERROR_CODES.NOT_IN_GROUP });
    }
    if (groupParticipantCount() < GROUP_LIMITS.MIN_PARTICIPANTS) {
      return ack({ ok: false, error: ERROR_CODES.GROUP_NOT_READY });
    }

    const sent = sendGroupMessage(io, session, result.text, message?.replyToId as string | undefined);
    if (!sent) {
      return ack({
        ok: false,
        error: message?.replyToId ? ERROR_CODES.MESSAGE_NOT_FOUND : ERROR_CODES.NOT_IN_GROUP,
      });
    }
    ack({ ok: true, ts: sent.ts });
  });

  guarded(io, socket, { event: EVENTS.GROUP_MESSAGE_UNSEND, bucket: 'action', checkBlock: true }, (session, payload, ack) => {
    if (!isGroupParticipant(session.id)) {
      return ack({ ok: false, error: ERROR_CODES.NOT_IN_GROUP });
    }
    const id = payload && typeof payload === 'object' ? (payload as { id?: unknown }).id : undefined;
    if (typeof id !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(id)) {
      return ack({ ok: false, error: ERROR_CODES.INVALID_MESSAGE });
    }

    const result = unsendGroupMessage(io, session.id, id);
    if (result === 'not-author') return ack({ ok: false, error: ERROR_CODES.NOT_MESSAGE_AUTHOR });
    if (result === 'not-found') return ack({ ok: false, error: ERROR_CODES.MESSAGE_NOT_FOUND });
    ack({ ok: true });
  });
}
