import { StyleSheet } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/tokens';

export const styles = StyleSheet.create({
  heading: { ...typography.label, color: colors.inkMuted, textAlign: 'center' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[4],
  },
  ringOuter: {
    width: 200,
    height: 200,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringInner: {
    width: 152,
    height: 152,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { ...typography.title, color: colors.ink },
  details: {
    ...typography.label,
    fontFamily: typography.address.fontFamily,
    color: colors.inkMuted,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 96,
    paddingBottom: spacing[2],
  },
});
