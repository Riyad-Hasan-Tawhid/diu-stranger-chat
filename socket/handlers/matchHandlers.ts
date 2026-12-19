import { ERROR_CODES, EVENTS } from '../../lib/constants.js';
import { guarded } from '../guard.js';
import { isMaintenance } from '../../services/settingsService.js';
import { makeIdle, startSearching } from '../../services/chatService.js';
import type { ChatServer, ChatSocket, ServerAck } from '../../lib/socketTypes.js';
import type { ChatSession } from '../../services/types.js';

/** FIND / NEXT / STOP. */
export function registerMatchHandlers(io: ChatServer, socket: ChatSocket): void {
  const start = (reason: string) => async (session: ChatSession, _payload: unknown, ack: (response: ServerAck) => void) => {
    if (isMaintenance()) {
      socket.emit(EVENTS.ERROR, { code: ERROR_CODES.MAINTENANCE });
      return ack({ ok: false, error: ERROR_CODES.MAINTENANCE });
    }
    startSearching(io, session, reason);
    ack({ ok: true });
  };

  // Start Chatting (also a no-op if already searching or chatting).
  guarded(io, socket, { event: EVENTS.FIND, bucket: 'action', checkBlock: true }, async (session, payload, ack) => {
    if (session.state === 'chatting') return ack({ ok: false, error: ERROR_CODES.NOT_IN_CHAT });
    return start('find')(session, payload, ack);
  });

  // Next Stranger: end current chat (if any), notify partner, queue again.
  guarded(io, socket, { event: EVENTS.NEXT, bucket: 'action', checkBlock: true }, start('next'));

  // Stop Chat: leave room + queue, go idle.
  guarded(io, socket, { event: EVENTS.STOP, bucket: 'action' }, async (session, _payload, ack) => {
    makeIdle(io, session, 'stopped');
    socket.emit(EVENTS.STOPPED, { reason: 'stopped' });
    ack({ ok: true });
  });
}
