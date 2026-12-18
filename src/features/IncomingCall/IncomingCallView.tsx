import { Text, View } from 'react-native';
import { Avatar } from '../../components/Avatar';
import { Banner } from '../../components/Banner';
import { CallControl } from '../../components/CallControl';
import { ScreenContainer } from '../../components/ScreenContainer';
import { styles } from './IncomingCall.styles';

interface IncomingCallViewProps {
  peerName: string;
  details: string;
  error: string | null;
  onReject: () => void;
  onAccept: () => void;
}

export function IncomingCallView({
  peerName,
  details,
  error,
  onReject,
  onAccept,
}: IncomingCallViewProps) {
  return (
    <ScreenContainer gap={12}>
      <Text style={styles.heading}>Incoming video call</Text>
      {error ? <Banner text={error} tone="danger" /> : null}
      <View style={styles.center}>
        <View style={styles.ringOuter}>
          <View style={styles.ringInner}>
            <Avatar name={peerName} />
          </View>
        </View>
        <Text style={styles.name}>{peerName}</Text>
        <Text style={styles.details}>{details}</Text>
      </View>
      <View style={styles.actions}>
        <CallControl
          variant="danger"
          icon="callEnd"
          accessibilityLabel="Reject call"
          label="Reject"
          onPress={onReject}
        />
        <CallControl
          variant="accept"
          icon="video"
          accessibilityLabel="Accept call"
          label="Accept"
          onPress={onAccept}
        />
      </View>
    </ScreenContainer>
  );
}
