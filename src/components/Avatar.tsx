import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme/tokens';
import { initialsOf } from '../utils/format';

interface AvatarProps {
  name: string;
  size?: number;
  background?: string;
}

export function Avatar({
  name,
  size = 112,
  background = colors.surface,
}: AvatarProps) {
  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, backgroundColor: background },
      ]}
    >
      <Text style={[styles.text, { fontSize: size * 0.3 }]}>
        {initialsOf(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { color: colors.ink, fontWeight: '600' },
});
