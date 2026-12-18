import { Pressable, Text, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { colors } from '../../theme/tokens';
import type { IconName } from '../../utils/iconPaths';
import { styles } from './Home.styles';

interface ModeCardProps {
  icon: IconName;
  title: string;
  subtitle: string;
  primary?: boolean;
  onPress: () => void;
}

export function ModeCard({
  icon,
  title,
  subtitle,
  primary,
  onPress,
}: ModeCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View
        style={[
          styles.iconCircle,
          { backgroundColor: primary ? colors.accent : colors.surfaceRaised },
        ]}
      >
        <Icon name={icon} color={primary ? colors.onAccent : colors.ink} />
      </View>
      <View style={styles.cardText}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardSubtitle}>{subtitle}</Text>
      </View>
      <Icon name="chevron" color={colors.inkMuted} />
    </Pressable>
  );
}
