import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius, typography } from '../theme/tokens';
import { Icon } from './Icon';
import type { IconName } from '../utils/iconPaths';

interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  icon?: IconName;
  disabled?: boolean;
}

export function PrimaryButton({
  title,
  onPress,
  icon,
  disabled,
}: PrimaryButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        (disabled || pressed) && styles.dimmed,
      ]}
    >
      {icon ? <Icon name={icon} color={colors.onAccent} size={20} /> : null}
      <Text style={styles.text}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dimmed: { opacity: 0.4 },
  text: { ...typography.body, fontWeight: '600', color: colors.onAccent },
});
