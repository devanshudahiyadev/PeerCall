import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { Icon } from './Icon';

interface HostRowProps {
  name: string;
  details: string;
  selected?: boolean;
  onPress: () => void;
}

export function HostRow({ name, details, selected, onPress }: HostRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Join ${name}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.text}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.details}>{details}</Text>
      </View>
      <Icon name="chevron" color={colors.inkMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[4],
  },
  selected: { borderColor: colors.accent },
  pressed: { backgroundColor: colors.surfaceRaised },
  text: { flex: 1, gap: 2 },
  name: { ...typography.headline, color: colors.ink },
  details: {
    ...typography.label,
    fontFamily: typography.address.fontFamily,
    color: colors.inkMuted,
  },
});
