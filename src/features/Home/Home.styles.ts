import { StyleSheet } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/tokens';

export const styles = StyleSheet.create({
  wordmark: {
    ...typography.label,
    letterSpacing: 1,
    fontWeight: '600',
    color: colors.accent,
  },
  hero: { ...typography.display, color: colors.ink },
  intro: { ...typography.body, color: colors.inkMuted },
  cards: { gap: spacing[3], marginTop: spacing[2] },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 20,
  },
  cardPressed: { backgroundColor: colors.surfaceRaised },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: { flex: 1, gap: spacing[1] },
  cardTitle: { ...typography.headline, color: colors.ink },
  cardSubtitle: { ...typography.label, color: colors.inkMuted },
  footer: {
    ...typography.caption,
    color: colors.inkMuted,
    textAlign: 'center',
    marginTop: 'auto',
  },
});
