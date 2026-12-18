import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { PILL_LABELS, PILL_TONES, type PillStatus } from '../utils/labels';

interface StatusPillProps {
  status: PillStatus;
  /** Overrides the default label, e.g. a reconnect attempt counter. */
  label?: string;
  /** Pill sits on video: no hairline border. */
  borderless?: boolean;
}

export function StatusPill({ status, label, borderless }: StatusPillProps) {
  const text = label ?? PILL_LABELS[status];
  return (
    <View
      accessible
      accessibilityLabel={`Status: ${text}`}
      style={[styles.pill, borderless && styles.borderless]}
    >
      <View
        style={[styles.dot, { backgroundColor: colors[PILL_TONES[status]] }]}
      />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: spacing[3],
  },
  borderless: { borderWidth: 0 },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  text: { ...typography.label, color: colors.ink },
});
