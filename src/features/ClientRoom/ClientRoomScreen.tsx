import type { ScreenProps } from '../../navigation/types';
import { ClientRoomView } from './ClientRoomView';
import { useClientRoom } from './useClientRoom';

export function ClientRoomScreen({ navigation }: ScreenProps<'ClientRoom'>) {
  const room = useClientRoom(navigation);
  return (
    <ClientRoomView
      target={room.target}
      peerName={room.peerName}
      status={room.status}
      banner={room.banner}
      previewing={room.previewing}
      mirror={room.mirror}
      onStartCall={room.startCall}
      onDisconnect={room.disconnect}
    />
  );
}
