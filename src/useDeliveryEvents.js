import { useEffect, useRef } from 'react';

const POLL_MS = 12000;

export function useDeliveryEvents(callback, enabled = true) {
  const fn = useRef(callback);
  fn.current = callback;

  useEffect(() => {
    if (!enabled) return;

    const socketUrl = import.meta.env.VITE_SOCKET_URL || '';
    const isLocal =
      typeof window !== 'undefined' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

    let disposed = false;
    let timer;
    let pollTimer;
    let socket = null;
    let lastEmit = 0;

    const emit = (event = { kind: 'poll' }) => {
      if (disposed) return;
      const now = Date.now();
      if (now - lastEmit < 150) return;
      lastEmit = now;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!disposed) fn.current(event);
      }, 180);
    };

    if (socketUrl || isLocal) {
      import('socket.io-client')
        .then(({ io }) => {
          if (disposed) return;
          socket = io(socketUrl || undefined, {
            withCredentials: true,
            transports: ['websocket'],
            reconnectionDelayMax: 15000,
            reconnectionAttempts: 12,
          });
          socket.on('delivery', emit);
          socket.on('connect', () => emit({ kind: 'connected' }));
        })
        .catch(() => {
          if (!disposed && !pollTimer) {
            pollTimer = setInterval(() => {
              if (!document.hidden) emit({ kind: 'poll' });
            }, POLL_MS);
          }
        });

      const reconnect = () => {
        if (socket && !socket.connected) socket.connect();
        else if (!socket) emit({ kind: 'online' });
      };
      window.addEventListener('online', reconnect);
      return () => {
        disposed = true;
        clearTimeout(timer);
        clearInterval(pollTimer);
        window.removeEventListener('online', reconnect);
        if (socket) {
          socket.removeAllListeners();
          socket.disconnect();
        }
      };
    }

    // Serverless fallback: adaptive polling without attempting WebSocket connections
    const pollNow = () => {
      if (!document.hidden) emit({ kind: 'poll' });
    };
    pollTimer = setInterval(pollNow, POLL_MS);
    window.addEventListener('online', pollNow);
    document.addEventListener('visibilitychange', pollNow);

    return () => {
      disposed = true;
      clearTimeout(timer);
      clearInterval(pollTimer);
      window.removeEventListener('online', pollNow);
      document.removeEventListener('visibilitychange', pollNow);
    };
  }, [enabled]);
}
