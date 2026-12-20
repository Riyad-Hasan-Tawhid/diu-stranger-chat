'use client';
import { useEffect, useState } from 'react';
import { connectSocket, getSocket } from '@/lib/socketClient';
import { EVENTS } from '@/lib/constants';

/** Live online counter for the landing page. */
export function useOnlineCount() {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;
    const onOnline = ({ count: onlineCount }: { count: number }) => setCount(onlineCount);
    socket.on(EVENTS.ONLINE, onOnline);
    connectSocket(socket);
    return () => {
      socket.off(EVENTS.ONLINE, onOnline);
    };
  }, []);
  return count;
}
