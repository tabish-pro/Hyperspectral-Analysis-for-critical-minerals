import { useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';

let socketInstance = null;

export default function useSocket() {
  const ref = useRef(null);

  useEffect(() => {
    if (!socketInstance) {
      socketInstance = io(window.location.origin, { path: '/socket.io', transports: ['websocket', 'polling'] });
    }
    ref.current = socketInstance;
    return () => {};
  }, []);

  const on  = useCallback((event, cb) => { ref.current?.on(event, cb); }, []);
  const off = useCallback((event, cb) => { ref.current?.off(event, cb); }, []);
  const emit = useCallback((event, data) => { ref.current?.emit(event, data); }, []);

  return { on, off, emit };
}
