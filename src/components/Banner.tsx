import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, typography } from '../theme/tokens';

interface BannerProps {
  text: string;
  tone: 'warning' | 'danger' | 'neutral';
}

const BACKGROUND = {
  warning: colors.warning,
  danger: colors.danger,
  neutral: colors.surface,
} as const;

const FOREGROUND = {
  warning: colors.onWarning,
  danger: colors.onDanger,
  neutral: colors.ink,
} as const;

export function Banner({ text, tone }: BannerProps) {
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        { backgroundColor: BACKGROUND[tone] },
        tone === 'neutral' && styles.bordered,
      ]}
    >
      <Text style={[styles.text, { color: FOREGROUND[tone] }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  bordered: { borderWidth: 1, borderColor: colors.border },
  text: { ...typography.label },
});
