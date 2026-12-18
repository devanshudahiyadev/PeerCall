import { Text, View } from 'react-native';
import { Banner } from '../../components/Banner';
import { Icon } from '../../components/Icon';
import { InfoRow } from '../../components/InfoRow';
import { ScreenContainer } from '../../components/ScreenContainer';
import { SecondaryButton } from '../../components/SecondaryButton';
import { StatusPill } from '../../components/StatusPill';
import type { ServerInfo } from '../../native/types';
import { colors } from '../../theme/tokens';
import { hostDisplayName } from '../../utils/format';
import type { PillStatus } from '../../utils/labels';
import { styles } from './HostLobby.styles';

interface HostLobbyViewProps {
  server: ServerInfo | null;
  status: PillStatus;
  peerName: string | null;
  error: string | null;
  onStop: () => void;
  onRetry: () => void;
}

export function HostLobbyView({
  server,
  status,
  peerName,
  error,
  onStop,
  onRetry,
}: HostLobbyViewProps) {
  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Host
        </Text>
        <StatusPill status={status} />
      </View>

      {error ? <Banner text={error} tone="danger" /> : null}

      {server ? (
        <View style={styles.card}>
          <InfoRow large copyable label="Room ID" value={server.roomId} />
          <View style={styles.divider} />
          <View style={styles.grid}>
            <View style={styles.gridCell}>
              <InfoRow label="IP address" value={server.ip} />
            </View>
            <View style={styles.gridCell}>
              <InfoRow label="Port" value={String(server.port)} />
            </View>
          </View>
          <Text style={styles.visibleAs}>
            Visible nearby as{' '}
            <Text style={styles.visibleName}>{server.serviceName}</Text>
          </Text>
        </View>
      ) : null}

      <View style={styles.waiting}>
        <View style={styles.ringOuter}>
          <View style={styles.ringInner}>
            <Icon name="host" color={colors.accent} size={32} />
          </View>
        </View>
        <Text style={styles.waitingTitle}>
          {peerName
            ? `${hostDisplayName(peerName)} connected`
            : 'Waiting for a client…'}
        </Text>
        <Text style={styles.waitingBody}>
          {peerName
            ? 'Incoming calls will ring here.'
            : 'Ask the other phone to tap Join a call. Incoming calls will ring here.'}
        </Text>
      </View>

      <View style={styles.actions}>
        {!server && error ? (
          <SecondaryButton title="Try again" onPress={onRetry} />
        ) : null}
        <SecondaryButton title="Stop server" tone="danger" onPress={onStop} />
      </View>
    </ScreenContainer>
  );
}
