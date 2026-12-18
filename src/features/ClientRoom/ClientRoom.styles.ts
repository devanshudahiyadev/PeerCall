import { StyleSheet } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/tokens';

export const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { ...typography.title, color: colors.ink, flexShrink: 1 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing[4],
    gap: spacing[1],
  },
  cardLabel: { ...typography.caption, color: colors.inkMuted },
  cardTitle: { ...typography.headline, color: colors.ink },
  cardAddress: {
    ...typography.label,
    fontFamily: typography.address.fontFamily,
    color: colors.inkMuted,
  },
  preview: {
    flex: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
  },
  previewText: { ...typography.label, color: colors.inkMuted },
  video: { ...StyleSheet.absoluteFill },
  actions: { gap: spacing[2] },
});
