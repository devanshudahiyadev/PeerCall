import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import type { RootStackParamList } from '../../navigation/types';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { PeerCall } from '../../native/PeerCallNative';
import type { HostFoundEvent } from '../../native/types';
import { useCallStore } from '../../store/callStore';
import { DEFAULT_PORT } from '../../utils/constants';
import { errorMessage } from '../../utils/labels';
import {
  formatRoomId,
  isValidIp,
  isValidPort,
  isValidRoomId,
} from '../../utils/validation';

interface FormErrors {
  ip: string | null;
  port: string | null;
  room: string | null;
}

const NO_ERRORS: FormErrors = { ip: null, port: null, room: null };

export function useJoin(
  navigation: NativeStackNavigationProp<RootStackParamList, 'Join'>,
) {
  const isFocused = useIsFocused();
  const hosts = useCallStore(s => s.hosts);
  const connectionState = useCallStore(s => s.connectionState);
  const lastError = useCallStore(s => s.lastError);
  const [ip, setIp] = useState('');
  const [port, setPort] = useState(String(DEFAULT_PORT));
  const [room, setRoom] = useState('');
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS);
  const [selectedHost, setSelectedHost] = useState<string | null>(null);

  // Discovery runs while this screen is in front.
  useFocusEffect(
    useCallback(() => {
      PeerCall.startDiscovery();
      return () => {
        PeerCall.stopDiscovery();
      };
    }, []),
  );

  // Leaving Join for good: drop any connection and the cached state.
  useEffect(
    () => () => {
      PeerCall.disconnect();
      useCallStore.getState().reset();
    },
    [],
  );

  useEffect(() => {
    if (isFocused && connectionState === 'connected')
      navigation.navigate('ClientRoom');
  }, [isFocused, connectionState, navigation]);

  const connectTo = (targetIp: string, targetPort: number, roomId: string) => {
    const store = useCallStore.getState();
    store.clearError();
    store.setClientTarget({ ip: targetIp, port: targetPort, roomId });
    PeerCall.connectToHost(targetIp, targetPort, roomId);
  };

  const connectToHost = (host: HostFoundEvent) => {
    setSelectedHost(host.name);
    setIp(host.ip);
    setPort(String(host.port));
    setRoom(host.roomId);
    setErrors(NO_ERRORS);
    connectTo(host.ip, host.port, host.roomId);
  };

  const connectManually = () => {
    const next: FormErrors = {
      ip: isValidIp(ip.trim())
        ? null
        : 'Enter a valid IPv4 address, e.g. 192.168.1.24',
      port: isValidPort(port) ? null : 'Port must be 1–65535',
      room: isValidRoomId(room) ? null : 'Format: ABC-123',
    };
    setErrors(next);
    if (next.ip || next.port || next.room) return;
    setSelectedHost(null);
    connectTo(ip.trim(), Number(port), room);
  };

  return {
    hosts,
    selectedHost,
    ip,
    port,
    room,
    errors,
    connecting: connectionState === 'connecting',
    error: lastError ? errorMessage(lastError) : null,
    setIp,
    setPort,
    setRoom: (value: string) => setRoom(formatRoomId(value)),
    connectToHost,
    connectManually,
  } as const;
}
