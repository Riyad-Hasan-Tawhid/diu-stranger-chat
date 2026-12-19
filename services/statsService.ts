import { EVENTS } from '../lib/constants.js';
import { onlineCount } from './sessionManager.js';
import type { ChatServer } from '../lib/socketTypes.js';

/** Broadcasts the online counter, at most once per interval and only when it changed. */
let lastSent = -1;

export function currentOnline() {
  return onlineCount();
}

export function broadcastOnline(io: ChatServer): void {
  const count = onlineCount();
  lastSent = count;
  io.emit(EVENTS.ONLINE, { count });
}

export function startStatsBroadcast(io: ChatServer, intervalMs = 3000): ReturnType<typeof setInterval> {
  const timer = setInterval(() => {
    const n = onlineCount();
    if (n !== lastSent) {
      broadcastOnline(io);
    }
  }, intervalMs);
  timer.unref();
  return timer;
}
