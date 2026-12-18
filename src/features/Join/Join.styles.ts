import { StyleSheet } from 'react-native';
import { colors, spacing, typography } from '../../theme/tokens';

export const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { ...typography.title, color: colors.ink },
  sectionLabel: { ...typography.label, color: colors.inkMuted },
  content: { gap: 20 },
  hosts: { gap: spacing[2] },
  empty: { ...typography.label, color: colors.inkMuted },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { ...typography.caption, color: colors.inkMuted },
  form: { gap: spacing[3] },
  formRow: { flexDirection: 'row', gap: spacing[3] },
  footer: { marginTop: 'auto', gap: spacing[2] },
  footerNote: {
    ...typography.caption,
    color: colors.inkMuted,
    textAlign: 'center',
  },
});
