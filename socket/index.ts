import { Server } from 'socket.io';
import type { Server as HttpServer } from 'node:http';
import { config } from '../server/config.js';
import { EVENTS } from '../lib/constants.js';
import { hashIdentifier } from '../utils/hash.js';
import { sanitizeDeviceId } from '../utils/validators.js';
import { createSession, ipConnectionCount } from '../services/sessionManager.js';
import { isBlocked } from '../services/blockService.js';
import { broadcastOnline, startStatsBroadcast } from '../services/statsService.js';
import { getPublicConfig } from '../services/settingsService.js';
import { startCleanup } from '../services/cleanup.js';
import { registerMatchHandlers } from './handlers/matchHandlers.js';
import { registerMessageHandlers } from './handlers/messageHandlers.js';
import { registerTypingHandlers } from './handlers/typingHandlers.js';
import { registerSeenHandlers } from './handlers/seenHandlers.js';
import { registerReportHandlers } from './handlers/reportHandlers.js';
import { registerDisconnectHandlers } from './handlers/disconnectHandlers.js';
import { registerGroupChatHandlers } from './handlers/groupChatHandlers.js';
import { getGroupParticipants } from '../services/groupChatService.js';
import { log } from '../utils/logger.js';
import type { ChatServer, ChatSocket, ClientToServerEvents, ServerToClientEvents, SocketData } from '../lib/socketTypes.js';

function clientIp(socket: ChatSocket): string {
  if (config.trustProxy) {
    const fwd = socket.handshake.headers['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd) return fwd.split(',')[0].trim();
  }
  return socket.handshake.address || 'unknown';
}

/** Attach Socket.IO to an existing http server. Returns { io, close }. */
export function attachSocketServer(httpServer: HttpServer): { io: ChatServer; close: () => Promise<void> } {
  const io: ChatServer = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(httpServer, {
    maxHttpBufferSize: config.limits.maxPayloadBytes,
    pingInterval: 20_000,
    pingTimeout: 20_000,
    serveClient: false,
    cors: config.allowedOrigins.length ? { origin: config.allowedOrigins, methods: ['GET', 'POST'] } : undefined,
    allowRequest: (req, cb) => {
      if (!config.allowedOrigins.length) return cb(null, true);
      const origin = req.headers.origin;
      // Non-browser clients have no Origin header; browsers must be on the allow-list.
      cb(null, !origin || config.allowedOrigins.includes(origin));
    },
  });

  // Connection admission: per-IP cap. (Blocked users may connect but cannot match.)
  io.use((socket, next) => {
    const ipHash = hashIdentifier(clientIp(socket));
    if (ipConnectionCount(ipHash) >= config.limits.maxConnectionsPerIp) {
      return next(new Error('too_many_connections'));
    }
    const deviceId = sanitizeDeviceId(socket.handshake.auth?.deviceId);
    socket.data.ipHash = ipHash;
    socket.data.identityKeys = deviceId
      ? [hashIdentifier(`d:${deviceId}`), ipHash]
      : [ipHash, ipHash];
    socket.data.onlineKey = deviceId ? socket.data.identityKeys[0] : socket.id;
    next();
  });

  io.on('connection', (socket) => {
    const { ipHash, onlineKey, identityKeys } = socket.data;
    if (!ipHash || !onlineKey || !identityKeys) {
      socket.disconnect(true);
      return;
    }
    const session = createSession({
      socketId: socket.id,
      ipHash,
      onlineKey,
      identityKeys,
    });

    broadcastOnline(io);
    socket.emit(EVENTS.CONFIG, getPublicConfig());
    socket.emit(EVENTS.GROUP_PARTICIPANTS, { participants: getGroupParticipants() });
    const b = isBlocked(session.identityKeys);
    if (b.blocked) socket.emit(EVENTS.BLOCKED, { until: b.until, reason: 'blocked' });

    registerMatchHandlers(io, socket);
    registerMessageHandlers(io, socket);
    registerTypingHandlers(io, socket);
    registerSeenHandlers(io, socket);
    registerReportHandlers(io, socket);
    registerGroupChatHandlers(io, socket);
    registerDisconnectHandlers(io, socket);
  });

  const stopStats = startStatsBroadcast(io);
  const stopCleanup = startCleanup(io);
  log.info('socket.ready');

  return {
    io,
    close: async () => {
      clearInterval(stopStats);
      stopCleanup();
      await new Promise((r) => io.close(r));
    },
  };
}
