import type { ScreenProps } from '../../navigation/types';
import { HostLobbyView } from './HostLobbyView';
import { useHostLobby } from './useHostLobby';

export function HostLobbyScreen({ navigation }: ScreenProps<'HostLobby'>) {
  const lobby = useHostLobby();
  return (
    <HostLobbyView
      server={lobby.server}
      status={lobby.status}
      peerName={lobby.peerName}
      error={lobby.error}
      onStop={() => navigation.goBack()}
      onRetry={lobby.retry}
    />
  );
}
