import { EVENTS } from '../../lib/constants.js';
import type { ChatServer, ChatSocket } from '../../lib/socketTypes.js';
import { getSession } from '../../services/sessionManager.js';
import { guarded } from '../guard.js';

export function registerSeenHandlers(io: ChatServer, socket: ChatSocket): void {
  guarded(io, socket, { event: EVENTS.SEEN, bucket: 'typing' }, async (session, payload) => {
    if (session.state !== 'chatting' || !session.roomId || !session.partnerId) return;
    const id = payload && typeof payload === 'object' ? (payload as { id?: unknown }).id : undefined;
    if (typeof id !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(id)) return;

    const sender = getSession(session.partnerId);
    if (
      !sender ||
      sender.state !== 'chatting' ||
      sender.roomId !== session.roomId ||
      !sender.sentMessageIds.has(id)
    ) return;

    sender.sentMessageIds.delete(id);
    io.to(sender.id).emit(EVENTS.SEEN, { id });
  });
}
