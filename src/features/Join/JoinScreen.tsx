import type { ScreenProps } from '../../navigation/types';
import { JoinView } from './JoinView';
import { useJoin } from './useJoin';

export function JoinScreen({ navigation }: ScreenProps<'Join'>) {
  const join = useJoin(navigation);
  return (
    <JoinView
      hosts={join.hosts}
      selectedHost={join.selectedHost}
      ip={join.ip}
      port={join.port}
      room={join.room}
      errors={join.errors}
      error={join.error}
      connecting={join.connecting}
      onIpChange={join.setIp}
      onPortChange={join.setPort}
      onRoomChange={join.setRoom}
      onHostPress={join.connectToHost}
      onConnect={join.connectManually}
    />
  );
}
