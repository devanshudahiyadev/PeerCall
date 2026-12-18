import { useEffect, useRef, useState } from 'react';
import type { CallState } from '../store/callStore';
import { formatDuration } from '../utils/format';

/** mm:ss since the call first connected; keeps counting through reconnects. */
export function useCallTimer(callState: CallState): string {
  const [seconds, setSeconds] = useState(0);
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    if (callState === 'idle') {
      startedAt.current = null;
      setSeconds(0);
      return undefined;
    }
    if (callState === 'connected' && startedAt.current === null) {
      startedAt.current = Date.now();
    }
    const id = setInterval(() => {
      if (startedAt.current !== null) {
        setSeconds(Math.floor((Date.now() - startedAt.current) / 1000));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [callState]);

  return formatDuration(seconds);
}
