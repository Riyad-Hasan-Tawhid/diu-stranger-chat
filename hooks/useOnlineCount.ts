'use client';
import { useEffect, useState } from 'react';
import { getSocket } from '@/lib/socketClient';
import { EVENTS } from '@/lib/constants';

/** Live online counter for the landing page. */
export function useOnlineCount() {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;
    const onOnline = ({ count: onlineCount }: { count: number }) => setCount(onlineCount);
    socket.on(EVENTS.ONLINE, onOnline);
    if (!socket.connected) socket.connect();
    return () => {
      socket.off(EVENTS.ONLINE, onOnline);
    };
  }, []);
  return count;
}
