import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { BackHandler } from 'react-native';
import type { ScreenProps } from '../../navigation/types';
import { PeerCall } from '../../native/PeerCallNative';
import { useCallStore } from '../../store/callStore';
import { hostDisplayName } from '../../utils/format';
import { IncomingCallView } from './IncomingCallView';

export function IncomingCallScreen(_: ScreenProps<'IncomingCall'>) {
  const incoming = useCallStore(s => s.incoming);
  const roomId = useCallStore(s => s.server?.roomId ?? '');
  const [error, setError] = useState<string | null>(null);

  // The call has to be answered or rejected; Back does nothing.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => true,
      );
      return () => subscription.remove();
    }, []),
  );

  const details = [incoming?.ip, roomId].filter(Boolean).join(' · ');

  return (
    <IncomingCallView
      peerName={hostDisplayName(incoming?.peerName ?? 'Unknown')}
      details={details}
      error={error}
      onReject={() => {
        PeerCall.rejectCall().catch((e: Error) => setError(e.message));
      }}
      onAccept={() => {
        setError(null);
        PeerCall.acceptCall().catch((e: Error) => setError(e.message));
      }}
    />
  );
}
