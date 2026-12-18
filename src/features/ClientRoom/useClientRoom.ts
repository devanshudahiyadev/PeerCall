import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { usePermissions } from '../../hooks/usePermissions';
import type { RootStackParamList } from '../../navigation/types';
import { PeerCall } from '../../native/PeerCallNative';
import { useCallStore } from '../../store/callStore';
import { MAX_RECONNECT_ATTEMPTS } from '../../utils/constants';
import { errorMessage } from '../../utils/labels';

export function useClientRoom(
  navigation: NativeStackNavigationProp<RootStackParamList, 'ClientRoom'>,
) {
  const permissions = usePermissions();
  const isFocused = useIsFocused();
  const target = useCallStore(s => s.clientTarget);
  const peerName = useCallStore(s => s.peerName);
  const connectionState = useCallStore(s => s.connectionState);
  const attempt = useCallStore(s => s.attempt);
  const facing = useCallStore(s => s.media.facing);
  const lastError = useCallStore(s => s.lastError);
  const [previewing, setPreviewing] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);

  // Camera preview only while this screen is in front, so a call can take the camera over.
  useFocusEffect(
    useCallback(() => {
      if (!permissions.granted) return undefined;
      PeerCall.startLocalPreview().then(
        () => setPreviewing(true),
        () => setPreviewing(false),
      );
      return () => {
        setPreviewing(false);
        PeerCall.stopLocalPreview();
      };
    }, [permissions.granted]),
  );

  // Native frees the camera when the app is backgrounded; bring the preview back on return.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && isFocused && permissions.granted) {
        PeerCall.startLocalPreview().then(
          () => setPreviewing(true),
          () => setPreviewing(false),
        );
      }
    });
    return () => subscription.remove();
  }, [isFocused, permissions.granted]);

  // The client gave up reconnecting: back to Join, which shows the error.
  useEffect(() => {
    if (connectionState === 'failed') navigation.goBack();
  }, [connectionState, navigation]);

  const startCall = async () => {
    setCallError(null);
    if (!permissions.granted && !(await permissions.request())) {
      navigation.navigate('Permissions', { next: 'Back' });
      return;
    }
    PeerCall.startVideoCall().catch((e: Error) => setCallError(e.message));
  };

  const disconnect = () => {
    PeerCall.disconnect();
    navigation.goBack();
  };

  const status =
    connectionState === 'connected'
      ? 'connected'
      : connectionState === 'reconnecting'
      ? 'reconnecting'
      : 'disconnected';
  const banner =
    status === 'reconnecting'
      ? {
          tone: 'warning' as const,
          text: `Reconnecting… attempt ${
            attempt ?? 1
          } of ${MAX_RECONNECT_ATTEMPTS}`,
        }
      : callError || lastError
      ? { tone: 'danger' as const, text: callError ?? errorMessage(lastError!) }
      : null;

  return {
    target,
    peerName,
    status,
    banner,
    previewing,
    mirror: facing === 'front',
    startCall,
    disconnect,
  } as const;
}
