import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

export function useDeliveryEvents(callback, enabled = true) {
  const fn = useRef(callback);
  fn.current = callback;
  useEffect(() => {
    if (!enabled) return;
    const socket = io(import.meta.env.VITE_SOCKET_URL || undefined, { withCredentials: true, transports: ['websocket'],
      reconnectionDelayMax: 15000, reconnectionAttempts: 12 });
    let timer;
    const update = event => {
      clearTimeout(timer);
      timer = setTimeout(() => fn.current(event), 180);
    };
    socket.on('delivery', update);
    socket.on('connect', () => update({ kind: 'connected' }));
    const reconnect = () => { if (!socket.connected) socket.connect(); };
    window.addEventListener('online', reconnect);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', reconnect);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [enabled]);
}
