import { useEffect, useState } from 'react';
import { PeerCall } from '../../native/PeerCallNative';
import { useCallStore } from '../../store/callStore';
import { errorMessage } from '../../utils/labels';

/** Starts the server on mount, stops it (and clears the store) when the screen is left. */
export function useHostLobby() {
  const server = useCallStore(s => s.server);
  const connectionState = useCallStore(s => s.connectionState);
  const peerName = useCallStore(s => s.peerName);
  const lastError = useCallStore(s => s.lastError);
  const [startError, setStartError] = useState<string | null>(null);

  const start = () => {
    setStartError(null);
    PeerCall.startLocalServer().catch((e: { code?: string; message: string }) =>
      setStartError(
        errorMessage({ code: e.code ?? 'start_failed', message: e.message }),
      ),
    );
  };

  useEffect(() => {
    start();
    return () => {
      PeerCall.stopLocalServer();
      useCallStore.getState().reset();
    };
  }, []);

  const peerConnected = connectionState === 'connected';
  const status = !server
    ? 'disconnected'
    : peerConnected
    ? 'connected'
    : 'waiting';
  const error = startError ?? (lastError ? errorMessage(lastError) : null);

  return {
    server,
    status,
    peerName: peerConnected ? peerName : null,
    error,
    retry: start,
  } as const;
}
