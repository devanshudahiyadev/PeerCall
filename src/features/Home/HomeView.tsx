import { Text, View } from 'react-native';
import { ScreenContainer } from '../../components/ScreenContainer';
import { ModeCard } from './ModeCard';
import { styles } from './Home.styles';

interface HomeViewProps {
  onHost: () => void;
  onJoin: () => void;
}

export function HomeView({ onHost, onJoin }: HomeViewProps) {
  return (
    <ScreenContainer>
      <Text style={styles.wordmark}>PEERCALL</Text>
      <Text style={styles.hero}>Video calls over your local network</Text>
      <Text style={styles.intro}>
        Both phones on the same Wi-Fi or hotspot. Nothing leaves your network.
      </Text>
      <View style={styles.cards}>
        <ModeCard
          primary
          icon="host"
          title="Host a call"
          subtitle="Start a local server and share the room ID."
          onPress={onHost}
        />
        <ModeCard
          icon="link"
          title="Join a call"
          subtitle="Find a nearby host or enter its IP address."
          onPress={onJoin}
        />
      </View>
      <Text style={styles.footer}>No internet, no cloud · Android</Text>
    </ScreenContainer>
  );
}
