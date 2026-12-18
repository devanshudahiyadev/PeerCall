import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, typography } from '../theme/tokens';
import type { IconName } from '../utils/iconPaths';
import { Icon } from './Icon';

export type CallControlVariant = 'on' | 'off' | 'danger' | 'accept';

interface CallControlProps {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  variant?: CallControlVariant;
  /** Caption under the button (incoming/outgoing screens). */
  label?: string;
  disabled?: boolean;
}

const BACKGROUND: Record<CallControlVariant, string> = {
  on: colors.control,
  off: colors.controlOff,
  danger: colors.danger,
  accept: colors.accent,
};

const ICON_COLOR: Record<CallControlVariant, string> = {
  on: colors.ink,
  off: colors.bg,
  danger: colors.onDanger,
  accept: colors.onAccent,
};

export function CallControl({
  icon,
  accessibilityLabel,
  onPress,
  variant = 'on',
  label,
  disabled,
}: CallControlProps) {
  const large = variant === 'danger' || variant === 'accept';
  const size = large ? 64 : 56;
  return (
    <View style={styles.wrapper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.button,
          { width: size, height: size, backgroundColor: BACKGROUND[variant] },
          (disabled || pressed) && styles.dimmed,
        ]}
      >
        <Icon name={icon} color={ICON_COLOR[variant]} size={large ? 28 : 24} />
      </Pressable>
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', gap: 8 },
  button: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dimmed: { opacity: 0.4 },
  label: { ...typography.label, color: colors.inkMuted },
});
