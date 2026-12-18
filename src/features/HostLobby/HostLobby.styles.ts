import { StyleSheet } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/tokens';

export const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { ...typography.title, color: colors.ink },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing[4],
    gap: spacing[4],
  },
  divider: { height: 1, backgroundColor: colors.border },
  grid: { flexDirection: 'row', gap: spacing[4] },
  gridCell: { flex: 1 },
  visibleAs: { ...typography.caption, color: colors.inkMuted },
  visibleName: { color: colors.ink },
  waiting: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[4],
  },
  ringOuter: {
    width: 120,
    height: 120,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringInner: {
    width: 80,
    height: 80,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waitingTitle: { ...typography.headline, color: colors.ink },
  waitingBody: {
    ...typography.label,
    color: colors.inkMuted,
    textAlign: 'center',
    maxWidth: 280,
  },
  actions: { gap: spacing[2] },
});
