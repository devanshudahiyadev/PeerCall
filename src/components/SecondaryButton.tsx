import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius, typography } from '../theme/tokens';

interface SecondaryButtonProps {
  title: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
  disabled?: boolean;
}

export function SecondaryButton({
  title,
  onPress,
  tone = 'default',
  disabled,
}: SecondaryButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.text, tone === 'danger' && styles.danger]}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.surfaceRaised },
  disabled: { opacity: 0.4 },
  text: { ...typography.body, fontWeight: '600', color: colors.ink },
  danger: { color: colors.danger },
});
