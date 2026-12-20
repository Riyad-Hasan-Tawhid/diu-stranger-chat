import { EVENTS } from '../../lib/constants.js';
import { config } from '../../server/config.js';
import { getSession, removeSession, resumeSession, sessionCount, suspendSession } from '../../services/sessionManager.js';
import { makeIdle } from '../../services/chatService.js';
import { matchingQueue } from '../../services/matchingQueue.js';
import { broadcastOnline, currentOnline } from '../../services/statsService.js';
import { leaveGroup } from '../../services/groupChatService.js';
import { log } from '../../utils/logger.js';
import type { ChatServer, ChatSocket } from '../../lib/socketTypes.js';

const cleanupTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function restoreDisconnectedSession(io: ChatServer, socket: ChatSocket) {
  if (!socket.recovered) return undefined;
  const { ipHash, onlineKey, identityKeys } = socket.data;
  if (!ipHash || !onlineKey || !identityKeys) return undefined;

  const session = resumeSession(socket.id, ipHash, onlineKey, identityKeys);
  if (!session) return undefined;

  const timer = cleanupTimers.get(socket.id);
  if (timer) clearTimeout(timer);
  cleanupTimers.delete(socket.id);

  if (session.state === 'chatting' && session.partnerId) {
    const partner = getSession(session.partnerId);
    if (partner?.connected) io.to(partner.id).emit(EVENTS.PARTNER_RESTORED);
  }
  log.info('socket.session_recovered', { online: currentOnline() });
  return session;
}

function finalizeDisconnectedSession(io: ChatServer, socketId: string): void {
  cleanupTimers.delete(socketId);
  const session = getSession(socketId);
  if (!session || session.connected) return;

  makeIdle(io, session, 'disconnected');
  removeSession(socketId);
  broadcastOnline(io);
  log.info('socket.recovery_expired', { online: currentOnline(), sessions: sessionCount() });
}

/** Preserve private room state briefly for Socket.IO connection-state recovery. */
export function registerDisconnectHandlers(io: ChatServer, socket: ChatSocket): void {
  socket.on('disconnect', (reason) => {
    try {
      const session = suspendSession(socket.id);
      if (!session) return;

      leaveGroup(io, socket.id);
      if (session.state === 'waiting') {
        matchingQueue.remove(session.id);
        session.state = 'idle';
        session.waitingSince = 0;
      }

      broadcastOnline(io);
      log.info('socket.disconnected', {
        reason,
        transport: socket.conn.transport.name,
        recovered: socket.recovered,
        online: currentOnline(),
      });

      if (reason === 'client namespace disconnect' || reason === 'server namespace disconnect') {
        finalizeDisconnectedSession(io, socket.id);
        return;
      }

      if (session.state === 'chatting' && session.partnerId) {
        const partner = getSession(session.partnerId);
        if (partner?.connected) io.to(partner.id).emit(EVENTS.PARTNER_RECONNECTING);
      }

      const timer = setTimeout(
        () => finalizeDisconnectedSession(io, socket.id),
        config.sessions.socketRecoveryGraceMs + 250
      );
      timer.unref();
      cleanupTimers.set(socket.id, timer);
    } catch (err) {
      log.error('socket.disconnect_error', { error: err instanceof Error ? err.message : String(err) });
    }
  });
}
