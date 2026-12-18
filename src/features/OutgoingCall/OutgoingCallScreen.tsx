import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';
import { BackHandler } from 'react-native';
import type { ScreenProps } from '../../navigation/types';
import { PeerCall } from '../../native/PeerCallNative';
import { useCallStore } from '../../store/callStore';
import { hostDisplayName } from '../../utils/format';
import { OutgoingCallView } from './OutgoingCallView';

export function OutgoingCallScreen(_: ScreenProps<'OutgoingCall'>) {
  const peerName = useCallStore(s => s.peerName);
  const roomId = useCallStore(s => s.clientTarget?.roomId ?? '');
  const mirror = useCallStore(s => s.media.facing === 'front');

  const cancel = () => {
    PeerCall.endCall();
  };

  // Back cancels the call.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          PeerCall.endCall();
          return true;
        },
      );
      return () => subscription.remove();
    }, []),
  );

  return (
    <OutgoingCallView
      peerName={hostDisplayName(peerName ?? 'Host')}
      roomId={roomId}
      mirror={mirror}
      onCancel={cancel}
    />
  );
}
