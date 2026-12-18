import { useEffect } from 'react';
import { Linking } from 'react-native';
import { usePermissions } from '../../hooks/usePermissions';
import type { ScreenProps } from '../../navigation/types';
import { PermissionsView } from './PermissionsView';

export function PermissionsScreen({
  navigation,
  route,
}: ScreenProps<'Permissions'>) {
  const permissions = usePermissions();
  const { next } = route.params;

  // Granted (by prompt or in Settings, re-checked when the app comes back): carry on.
  useEffect(() => {
    if (!permissions.granted) return;
    if (next === 'HostLobby') {
      navigation.replace('HostLobby');
    } else {
      navigation.goBack();
    }
  }, [permissions.granted, next, navigation]);

  return (
    <PermissionsView
      statuses={permissions.statuses}
      onOpenSettings={() => Linking.openSettings()}
      onTryAgain={() => permissions.request()}
    />
  );
}
