import { usePermissions } from '../../hooks/usePermissions';
import type { ScreenProps } from '../../navigation/types';
import { useCallStore } from '../../store/callStore';
import { HomeView } from './HomeView';

export function HomeScreen({ navigation }: ScreenProps<'Home'>) {
  const setRole = useCallStore(s => s.setRole);
  const permissions = usePermissions();

  const host = async () => {
    setRole('host');
    const ok = permissions.granted || (await permissions.request());
    if (ok) {
      navigation.navigate('HostLobby');
    } else {
      navigation.navigate('Permissions', { next: 'HostLobby' });
    }
  };

  const join = () => {
    setRole('client');
    navigation.navigate('Join');
  };

  return <HomeView onHost={host} onJoin={join} />;
}
