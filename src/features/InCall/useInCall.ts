import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';
import { Alert, BackHandler } from 'react-native';
import { useCallTimer } from '../../hooks/useCallTimer';
import { PeerCall } from '../../native/PeerCallNative';
import { useCallStore } from '../../store/callStore';
import { MAX_RECONNECT_ATTEMPTS } from '../../utils/constants';
import { hostDisplayName } from '../../utils/format';

// A failed toggle leaves the state unchanged; the next mediaState event keeps the UI honest.
const ignoreFailure = (promise: Promise<unknown>) => {
  promise.catch(() => undefined);
};

const confirmEnd = () =>
  Alert.alert('End call?', 'You will leave the call.', [
    { text: 'Stay', style: 'cancel' },
    {
      text: 'End call',
      style: 'destructive',
      onPress: () => PeerCall.endCall(),
    },
  ]);

export function useInCall() {
  const callState = useCallStore(s => s.callState);
  const peerName = useCallStore(s => s.peerName);
  const media = useCallStore(s => s.media);
  const attempt = useCallStore(s => s.attempt);
  const connectionState = useCallStore(s => s.connectionState);
  const duration = useCallTimer(callState);

  // Back asks before ending the call.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          confirmEnd();
          return true;
        },
      );
      return () => subscription.remove();
    }, []),
  );

  const reconnecting = callState === 'reconnecting';
  const signalingAttempt =
    connectionState === 'reconnecting' && attempt ? attempt : null;
  const bannerText = reconnecting
    ? signalingAttempt
      ? `Network lost. Reconnecting… attempt ${signalingAttempt} of ${MAX_RECONNECT_ATTEMPTS}`
      : 'Network lost. Reconnecting…'
    : null;

  return {
    peerName: hostDisplayName(peerName ?? 'Call'),
    duration,
    media,
    status: reconnecting ? 'reconnecting' : 'connected',
    connecting: callState === 'connecting',
    bannerText,
    toggleMic: () => ignoreFailure(PeerCall.toggleMicrophone()),
    toggleCamera: () => ignoreFailure(PeerCall.toggleCamera()),
    switchCamera: () => ignoreFailure(PeerCall.switchCamera()),
    endCall: confirmEnd,
  } as const;
}
