import { ScrollView, Text, View } from 'react-native';
import { Banner } from '../../components/Banner';
import { HostRow } from '../../components/HostRow';
import { PrimaryButton } from '../../components/PrimaryButton';
import { ScreenContainer } from '../../components/ScreenContainer';
import { StatusPill } from '../../components/StatusPill';
import { TextField } from '../../components/TextField';
import type { HostFoundEvent } from '../../native/types';
import { formatAddress, hostDisplayName } from '../../utils/format';
import { styles } from './Join.styles';

interface JoinViewProps {
  hosts: HostFoundEvent[];
  selectedHost: string | null;
  ip: string;
  port: string;
  room: string;
  errors: { ip: string | null; port: string | null; room: string | null };
  error: string | null;
  connecting: boolean;
  onIpChange: (value: string) => void;
  onPortChange: (value: string) => void;
  onRoomChange: (value: string) => void;
  onHostPress: (host: HostFoundEvent) => void;
  onConnect: () => void;
}

export function JoinView(props: JoinViewProps) {
  return (
    <ScreenContainer gap={20}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Join
        </Text>
        <StatusPill status="scanning" />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {props.error ? <Banner text={props.error} tone="danger" /> : null}

        <Text style={styles.sectionLabel}>Nearby hosts</Text>
        <View style={styles.hosts}>
          {props.hosts.length === 0 ? (
            <Text style={styles.empty}>Looking for hosts on your network…</Text>
          ) : (
            props.hosts.map(host => (
              <HostRow
                key={host.name}
                name={hostDisplayName(host.name)}
                details={`${formatAddress(host.ip, host.port)} · ${
                  host.roomId
                }`}
                selected={props.selectedHost === host.name}
                onPress={() => props.onHostPress(host)}
              />
            ))
          )}
        </View>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or enter manually</Text>
          <View style={styles.dividerLine} />
        </View>

        <View style={styles.form}>
          <TextField
            label="Host IP address"
            value={props.ip}
            onChangeText={props.onIpChange}
            error={props.errors.ip}
            keyboardType="numbers-and-punctuation"
            autoCapitalize="none"
          />
          <View style={styles.formRow}>
            <TextField
              label="Port"
              value={props.port}
              onChangeText={props.onPortChange}
              error={props.errors.port}
              keyboardType="number-pad"
            />
            <TextField
              label="Room ID"
              value={props.room}
              onChangeText={props.onRoomChange}
              error={props.errors.room}
              placeholder="ABC-123"
              autoCapitalize="characters"
              maxLength={7}
            />
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton
          title={props.connecting ? 'Connecting…' : 'Connect'}
          disabled={props.connecting}
          onPress={props.onConnect}
        />
        <Text style={styles.footerNote}>
          Both phones must be on the same network.
        </Text>
      </View>
    </ScreenContainer>
  );
}
