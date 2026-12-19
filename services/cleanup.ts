import { EVENTS } from '../lib/constants.js';
import { config } from '../server/config.js';
import { allSessions, getSession } from './sessionManager.js';
import { allRooms, leaveRoom } from './roomManager.js';
import { matchingQueue } from './matchingQueue.js';
import { makeIdle } from './chatService.js';
import { sweepQueue } from './matcher.js';
import { pruneBlocks } from './blockService.js';
import { pruneReports } from './reportService.js';
import { refreshSettings, getPublicConfig } from './settingsService.js';
import { log } from '../utils/logger.js';
import type { ChatServer } from '../lib/socketTypes.js';

/** Periodic housekeeping: orphan rooms, stale queue entries, idle timeouts, expired blocks. */
export function startCleanup(io: ChatServer): () => void {
  const sweepTimer = setInterval(() => {
    try {
      sweepQueue(io);

      const now = Date.now();
      // Orphan rooms (a member vanished without a disconnect event).
      for (const room of [...allRooms()]) {
        const members = room.members.map(getSession);
        if (members.some((m) => !m || m.roomId !== room.id)) {
          const alive = members.find((m) => m && m.roomId === room.id);
          if (alive) {
            leaveRoom(io, alive);
            io.to(alive.id).emit(EVENTS.PARTNER_LEFT, { reason: 'disconnected' });
          }
          log.warn('cleanup.orphan_room');
        }
      }
      // Queue entries without a live waiting session.
      for (const id of matchingQueue.ids()) {
        const s = getSession(id);
        if (!s || s.state !== 'waiting') matchingQueue.remove(id);
      }
      // Timeouts.
      for (const s of [...allSessions()]) {
        if (s.state === 'waiting' && now - s.waitingSince > config.sessions.queueTimeoutMs) {
          makeIdle(io, s, 'timeout');
          io.to(s.id).emit(EVENTS.STOPPED, { reason: 'timeout' });
        } else if (s.state === 'chatting' && now - s.lastActivity > config.sessions.chatIdleTimeoutMs) {
          makeIdle(io, s, 'timeout');
          io.to(s.id).emit(EVENTS.STOPPED, { reason: 'timeout' });
        }
      }
    } catch (err) {
      log.error('cleanup.error', { error: err instanceof Error ? err.message : String(err) });
    }
  }, config.matching.sweepIntervalMs);
  sweepTimer.unref();

  const slowTimer = setInterval(async () => {
    pruneBlocks();
    pruneReports();
    if (await refreshSettings()) io.emit(EVENTS.CONFIG, getPublicConfig());
  }, 30_000);
  slowTimer.unref();

  return () => {
    clearInterval(sweepTimer);
    clearInterval(slowTimer);
  };
}
