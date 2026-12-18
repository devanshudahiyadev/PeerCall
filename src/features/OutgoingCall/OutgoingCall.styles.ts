import { StyleSheet } from 'react-native';
import { colors, spacing, typography } from '../../theme/tokens';

export const styles = StyleSheet.create({
  video: { ...StyleSheet.absoluteFill },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  hint: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[3],
  },
  title: { ...typography.title, color: colors.ink },
  subtitle: { ...typography.label, color: colors.inkMuted },
  actions: { alignItems: 'center', paddingBottom: spacing[2] },
});
