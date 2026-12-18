import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '../theme/tokens';
import type { Notice } from '../utils/labels';
import { Banner } from './Banner';

export function Toast({ notice }: { notice: Notice | null }) {
  const insets = useSafeAreaInsets();
  if (!notice) return null;
  return (
    <View
      pointerEvents="none"
      style={[styles.host, { top: insets.top + spacing[2] }]}
    >
      <Banner text={notice.text} tone={notice.tone} />
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: spacing[4], right: spacing[4] },
});
