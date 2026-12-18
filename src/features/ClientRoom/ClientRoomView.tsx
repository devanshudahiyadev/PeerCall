import { Text, View } from 'react-native';
import { Banner } from '../../components/Banner';
import { Icon } from '../../components/Icon';
import { PrimaryButton } from '../../components/PrimaryButton';
import { ScreenContainer } from '../../components/ScreenContainer';
import { SecondaryButton } from '../../components/SecondaryButton';
import { StatusPill } from '../../components/StatusPill';
import type { ClientTarget } from '../../store/callStore';
import { PeerCallVideoView } from '../../native/PeerCallVideoView';
import { colors } from '../../theme/tokens';
import { formatAddress, hostDisplayName } from '../../utils/format';
import type { PillStatus } from '../../utils/labels';
import { styles } from './ClientRoom.styles';

interface ClientRoomViewProps {
  target: ClientTarget | null;
  peerName: string | null;
  status: PillStatus;
  banner: { tone: 'warning' | 'danger'; text: string } | null;
  previewing: boolean;
  mirror: boolean;
  onStartCall: () => void;
  onDisconnect: () => void;
}

export function ClientRoomView(props: ClientRoomViewProps) {
  const { target } = props;
  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
          {target ? `Room ${target.roomId}` : 'Room'}
        </Text>
        <StatusPill status={props.status} />
      </View>

      {props.banner ? (
        <Banner text={props.banner.text} tone={props.banner.tone} />
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardLabel}>Connected to</Text>
        <Text style={styles.cardTitle}>
          {hostDisplayName(props.peerName ?? 'Host')}
        </Text>
        {target ? (
          <Text style={styles.cardAddress}>
            {formatAddress(target.ip, target.port)}
          </Text>
        ) : null}
      </View>

      <View style={styles.preview}>
        {props.previewing ? (
          <PeerCallVideoView
            stream="local"
            mirror={props.mirror}
            style={styles.video}
          />
        ) : (
          <>
            <Icon name="video" color={colors.inkMuted} size={32} />
            <Text style={styles.previewText}>Your camera preview</Text>
          </>
        )}
      </View>

      <View style={styles.actions}>
        <PrimaryButton
          icon="video"
          title="Start video call"
          disabled={props.status !== 'connected'}
          onPress={props.onStartCall}
        />
        <SecondaryButton title="Disconnect" onPress={props.onDisconnect} />
      </View>
    </ScreenContainer>
  );
}
