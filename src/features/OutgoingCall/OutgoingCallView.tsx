import { Text, View } from 'react-native';
import { Avatar } from '../../components/Avatar';
import { CallControl } from '../../components/CallControl';
import { ScreenContainer } from '../../components/ScreenContainer';
import { PeerCallVideoView } from '../../native/PeerCallVideoView';
import { colors } from '../../theme/tokens';
import { styles } from './OutgoingCall.styles';

interface OutgoingCallViewProps {
  peerName: string;
  roomId: string;
  mirror: boolean;
  onCancel: () => void;
}

export function OutgoingCallView({
  peerName,
  roomId,
  mirror,
  onCancel,
}: OutgoingCallViewProps) {
  return (
    <ScreenContainer gap={12} background={colors.surfaceRaised}>
      <PeerCallVideoView stream="local" mirror={mirror} style={styles.video} />
      <View pointerEvents="none" style={styles.scrim} />
      <Text style={styles.hint}>Your camera</Text>
      <View style={styles.center}>
        <Avatar name={peerName} />
        <Text style={styles.title}>Calling {peerName}…</Text>
        <Text style={styles.subtitle}>Ringing · Room {roomId}</Text>
      </View>
      <View style={styles.actions}>
        <CallControl
          variant="danger"
          icon="callEnd"
          accessibilityLabel="Cancel call"
          label="Cancel"
          onPress={onCancel}
        />
      </View>
    </ScreenContainer>
  );
}
