import { EVENTS } from '../../lib/constants.js';
import { getSession, removeSession } from '../../services/sessionManager.js';
import { makeIdle } from '../../services/chatService.js';
import { sessionCount } from '../../services/sessionManager.js';
import { broadcastOnline } from '../../services/statsService.js';
import { log } from '../../utils/logger.js';
import { leaveGroup } from '../../services/groupChatService.js';
import type { ChatServer, ChatSocket } from '../../lib/socketTypes.js';

/** Remove the user from queue/room, tell the partner, and free every reference. */
export function registerDisconnectHandlers(io: ChatServer, socket: ChatSocket): void {
  socket.on('disconnect', () => {
    try {
      leaveGroup(io, socket.id);
      const session = getSession(socket.id);
      if (!session) return;
      makeIdle(io, session, 'disconnected');
      removeSession(socket.id);
      broadcastOnline(io);
      log.debug('socket.disconnected', { online: sessionCount() });
    } catch (err) {
      log.error('socket.disconnect_error', { error: err instanceof Error ? err.message : String(err) });
    }
  });
}

export { EVENTS };
