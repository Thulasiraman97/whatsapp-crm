// ============================================
// WeLe EdTech - Socket.IO Hook
// ============================================
import { useEffect, useRef, useCallback, useState } from 'react';
import { io } from 'socket.io-client';

let globalSocket = null;

function getSocket() {
  if (!globalSocket) {
    globalSocket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return globalSocket;
}

export function useSocket() {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    socketRef.current = getSocket();
    const socket = socketRef.current;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    if (socket.connected) setConnected(true);

    return () => {
      // Don't disconnect global socket on unmount
    };
  }, []);

  const on = useCallback((event, handler) => {
    const socket = socketRef.current;
    if (!socket) return () => {};
    socket.on(event, handler);
    return () => socket.off(event, handler);
  }, []);

  return { socket: socketRef.current, connected, on };
}
