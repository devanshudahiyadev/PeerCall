/**
 * Temporary debug screen for the native signaling, discovery and call layer.
 * @format
 */

import { useEffect, useState } from 'react';
import {
  PermissionsAndroid,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { PeerCall, subscribe } from './src/native/PeerCallNative';
import { PeerCallVideoView } from './src/native/PeerCallVideoView';
import type {
  CallStateName,
  HostFoundEvent,
  MediaStateEvent,
} from './src/native/types';

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <DebugScreen />
    </SafeAreaProvider>
  );
}

const initialMedia: MediaStateEvent = {
  mic: true,
  camera: true,
  facing: 'front',
  remoteVideo: true,
};

async function ensurePermissions() {
  const result = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.CAMERA,
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  ]);
  if (
    Object.values(result).some(r => r !== PermissionsAndroid.RESULTS.GRANTED)
  ) {
    throw new Error('camera/microphone permission denied');
  }
}

function DebugScreen() {
  const insets = useSafeAreaInsets();
  const [ip, setIp] = useState('');
  const [port, setPort] = useState('8890');
  const [room, setRoom] = useState('');
  const [hosts, setHosts] = useState<HostFoundEvent[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [callState, setCallState] = useState<CallStateName | 'idle'>('idle');
  const [incoming, setIncoming] = useState<string | null>(null);
  const [media, setMedia] = useState<MediaStateEvent>(initialMedia);

  const append = (line: string) =>
    setLog(prev => [`${new Date().toLocaleTimeString()} ${line}`, ...prev]);

  useEffect(
    () =>
      subscribe({
        serverState: e => append(`serverState ${JSON.stringify(e)}`),
        hostFound: e => {
          append(`hostFound ${JSON.stringify(e)}`);
          setHosts(prev => [...prev.filter(h => h.name !== e.name), e]);
        },
        hostLost: e => {
          append(`hostLost ${e.name}`);
          setHosts(prev => prev.filter(h => h.name !== e.name));
        },
        connectionState: e => append(`connectionState ${JSON.stringify(e)}`),
        error: e => append(`error ${e.code}: ${e.message}`),
        incomingCall: e => {
          append(`incomingCall ${JSON.stringify(e)}`);
          setIncoming(e.peerName);
        },
        callAccepted: () => append('callAccepted'),
        callRejected: e => {
          append(`callRejected ${e.reason ?? ''}`);
          setCallState('idle');
        },
        callState: e => {
          append(`callState ${e.state}`);
          setCallState(e.state);
          setIncoming(null);
        },
        callEnded: e => {
          append(`callEnded ${e.reason}`);
          setCallState('idle');
          setIncoming(null);
          setMedia(initialMedia);
        },
        mediaState: e => setMedia(e),
      }),
    [],
  );

  const run =
    (label: string, action: () => Promise<unknown>, needsPermissions = false) =>
    () =>
      (needsPermissions ? ensurePermissions().then(action) : action()).then(
        result => append(`${label} ok ${result ? JSON.stringify(result) : ''}`),
        (e: Error) => append(`${label} failed: ${e.message}`),
      );

  const inCall = callState !== 'idle';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 24 }}
    >
      <View style={styles.row}>
        <Button
          title="Start server"
          onPress={run('startLocalServer', PeerCall.startLocalServer)}
        />
        <Button
          title="Stop"
          onPress={run('stopLocalServer', PeerCall.stopLocalServer)}
        />
      </View>
      <View style={styles.row}>
        <Button
          title="Discover"
          onPress={run('startDiscovery', PeerCall.startDiscovery)}
        />
        <Button
          title="Stop discover"
          onPress={run('stopDiscovery', PeerCall.stopDiscovery)}
        />
      </View>
      {hosts.map(h => (
        <Pressable
          key={h.name}
          onPress={() => {
            setIp(h.ip);
            setPort(String(h.port));
            setRoom(h.roomId);
          }}
        >
          <Text style={styles.host}>
            {h.name} · {h.ip}:{h.port} · {h.roomId}
          </Text>
        </Pressable>
      ))}
      <View style={styles.row}>
        <TextInput
          style={[styles.input, styles.flex2]}
          placeholder="IP"
          value={ip}
          onChangeText={setIp}
          autoCapitalize="none"
        />
        <TextInput
          style={styles.input}
          placeholder="Port"
          value={port}
          onChangeText={setPort}
          keyboardType="number-pad"
        />
        <TextInput
          style={styles.input}
          placeholder="ABC-123"
          value={room}
          onChangeText={setRoom}
          autoCapitalize="characters"
        />
      </View>
      <View style={styles.row}>
        <Button
          title="Connect"
          onPress={run('connectToHost', () =>
            PeerCall.connectToHost(ip, Number(port), room),
          )}
        />
        <Button
          title="Disconnect"
          onPress={run('disconnect', PeerCall.disconnect)}
        />
      </View>

      <Text style={styles.section}>
        Call: {callState}
        {incoming ? ` · incoming from ${incoming}` : ''}
      </Text>
      <View style={styles.row}>
        <Button
          title="Preview"
          onPress={run('startLocalPreview', PeerCall.startLocalPreview, true)}
        />
        <Button
          title="Stop preview"
          onPress={run('stopLocalPreview', PeerCall.stopLocalPreview)}
        />
      </View>
      <View style={styles.row}>
        <Button
          title="Call"
          onPress={run('startVideoCall', PeerCall.startVideoCall, true)}
        />
        <Button
          title="Accept"
          onPress={run('acceptCall', PeerCall.acceptCall, true)}
        />
        <Button
          title="Reject"
          onPress={run('rejectCall', PeerCall.rejectCall)}
        />
        <Button title="End" onPress={run('endCall', PeerCall.endCall)} />
      </View>
      <View style={styles.row}>
        <Button
          title={`Mic ${media.mic ? 'on' : 'off'}`}
          onPress={run('toggleMicrophone', PeerCall.toggleMicrophone)}
        />
        <Button
          title={`Cam ${media.camera ? 'on' : 'off'}`}
          onPress={run('toggleCamera', PeerCall.toggleCamera)}
        />
        <Button
          title={`Switch (${media.facing})`}
          onPress={run('switchCamera', PeerCall.switchCamera)}
        />
      </View>
      <View style={styles.videoBox}>
        <PeerCallVideoView stream="remote" style={styles.remote} />
        {inCall && !media.remoteVideo && (
          <Text style={styles.remoteOff}>Remote camera off</Text>
        )}
        <PeerCallVideoView
          stream="local"
          mirror={media.facing === 'front'}
          style={styles.local}
        />
      </View>

      {log.map((line, i) => (
        <Text key={i} style={styles.logLine}>
          {line}
        </Text>
      ))}
    </ScrollView>
  );
}

function Button({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable style={styles.button} onPress={onPress}>
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 12, backgroundColor: '#fff' },
  row: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  button: {
    flex: 1,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 12 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 8,
    color: '#000',
  },
  flex2: { flex: 2 },
  host: {
    padding: 8,
    marginBottom: 4,
    backgroundColor: '#e0f2fe',
    borderRadius: 6,
    color: '#000',
  },
  section: { fontWeight: '700', marginVertical: 6, color: '#000' },
  videoBox: {
    height: 280,
    backgroundColor: '#111',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 8,
  },
  remote: { ...StyleSheet.absoluteFill },
  remoteOff: {
    position: 'absolute',
    alignSelf: 'center',
    top: 120,
    color: '#fff',
  },
  local: { position: 'absolute', right: 8, bottom: 8, width: 90, height: 120 },
  logLine: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: '#111',
    marginBottom: 2,
  },
});

export default App;
