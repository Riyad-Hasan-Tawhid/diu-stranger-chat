import { EVENTS } from '../../lib/constants.js';
import { guarded } from '../guard.js';
import { isBoolean } from '../../utils/validators.js';
import type { ChatServer, ChatSocket } from '../../lib/socketTypes.js';

export function registerTypingHandlers(io: ChatServer, socket: ChatSocket): void {
  guarded(io, socket, { event: EVENTS.TYPING, bucket: 'typing' }, async (session, payload) => {
    if (session.state !== 'chatting' || !session.roomId) return;
    const isTyping = payload && typeof payload === 'object' ? (payload as { isTyping?: unknown }).isTyping : undefined;
    if (!isBoolean(isTyping)) return;
    socket.to(session.roomId).emit(EVENTS.TYPING, { isTyping });
  });
}
