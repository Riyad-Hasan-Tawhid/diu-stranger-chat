'use client';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from './socketTypes.js';

export type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
let socket: ClientSocket | null = null;

function reconnectOnBrowserResume() {
  if (!socket || socket.connected) return;
  socket.connect();
}

function getDeviceId() {
  // Random anonymous id kept only in this browser; lets us block abusers without accounts.
  try {
    let id = localStorage.getItem('dsc_device');
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem('dsc_device', id);
    }
    return id;
  } catch {
    return undefined;
  }
}

/** Singleton Socket.IO client (shared by the landing counter and the chat page). */
export function getSocket() {
  if (typeof window === 'undefined') return null;
  if (!socket) {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || undefined;
    socket = io(url, {
      autoConnect: false,
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10_000,
      timeout: 20_000,
      auth: { deviceId: getDeviceId() },
    }) as ClientSocket;
    window.addEventListener('online', reconnectOnBrowserResume);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reconnectOnBrowserResume();
    });
  }
  return socket;
}

export function connectSocket(client: ClientSocket): void {
  if (!client.connected && !client.active) client.connect();
}

export function requireSocket(): ClientSocket {
  const client = getSocket();
  if (!client) throw new Error('Socket.IO is only available in the browser');
  return client;
}
