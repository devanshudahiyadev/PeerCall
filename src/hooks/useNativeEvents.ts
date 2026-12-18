import { useEffect } from 'react';
import { subscribe } from '../native/PeerCallNative';
import { useCallStore } from '../store/callStore';

/** The one native subscription. Mount it once, in App. */
export function useNativeEvents(): void {
  useEffect(() => {
    const store = () => useCallStore.getState();
    return subscribe({
      serverState: e => store().applyServerState(e),
      hostFound: e => store().applyHostFound(e),
      hostLost: e => store().applyHostLost(e.name),
      connectionState: e => store().applyConnectionState(e),
      error: e => store().applyError(e),
      incomingCall: e => store().applyIncomingCall(e),
      callState: e => store().applyCallState(e),
      callRejected: e => store().applyCallRejected(e),
      callEnded: e => store().applyCallEnded(e),
      mediaState: e => store().applyMediaState(e),
    });
  }, []);
}
