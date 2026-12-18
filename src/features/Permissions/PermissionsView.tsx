import { Text, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { PrimaryButton } from '../../components/PrimaryButton';
import { ScreenContainer } from '../../components/ScreenContainer';
import { SecondaryButton } from '../../components/SecondaryButton';
import { colors } from '../../theme/tokens';
import { PERMISSION_LABELS } from '../../utils/labels';
import type {
  PermissionStatus,
  PermissionStatuses,
} from '../../utils/permissions';
import { styles } from './Permissions.styles';

interface PermissionsViewProps {
  statuses: PermissionStatuses;
  /** Permissions are granted but the camera or microphone could not be used. */
  unavailable: boolean;
  onOpenSettings: () => void;
  onTryAgain: () => void;
}

const STATUS_TEXT: Record<PermissionStatus, string> = {
  granted: 'Allowed',
  denied: 'Denied',
  blocked: 'Denied',
  unknown: 'Not asked yet',
};

const STATUS_COLOR: Record<PermissionStatus, string> = {
  granted: colors.accent,
  denied: colors.danger,
  blocked: colors.danger,
  unknown: colors.warning,
};

const ROWS = ['camera', 'microphone'] as const;

export function PermissionsView({
  statuses,
  unavailable,
  onOpenSettings,
  onTryAgain,
}: PermissionsViewProps) {
  return (
    <ScreenContainer gap={20}>
      <View style={styles.content}>
        <View style={styles.badge}>
          <Icon name="video" color={colors.danger} size={32} />
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {unavailable
            ? 'Camera or microphone unavailable'
            : 'Camera and microphone needed'}
        </Text>
        <Text style={styles.body}>
          {unavailable
            ? 'PeerCall could not use the camera or microphone. Another app may be using it, or access is restricted on this device.'
            : 'PeerCall needs both to make a video call. Access was denied — allow it in Settings, then come back here.'}
        </Text>
        <View style={styles.list}>
          {ROWS.map((key, index) => (
            <View
              key={key}
              style={[styles.row, index < ROWS.length - 1 && styles.rowDivider]}
            >
              <Text style={styles.rowLabel}>{PERMISSION_LABELS[key]}</Text>
              <View style={styles.status}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: STATUS_COLOR[statuses[key]] },
                  ]}
                />
                <Text style={styles.statusText}>
                  {STATUS_TEXT[statuses[key]]}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </View>
      <View style={styles.actions}>
        <PrimaryButton title="Open Settings" onPress={onOpenSettings} />
        <SecondaryButton title="Try again" onPress={onTryAgain} />
      </View>
    </ScreenContainer>
  );
}
