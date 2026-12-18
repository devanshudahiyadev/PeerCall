/**
 * Temporary debug screen for the native signaling + discovery layer.
 * @format
 */

import { useEffect, useState } from 'react';
import {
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
import type { HostFoundEvent } from './src/native/types';

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <DebugScreen />
    </SafeAreaProvider>
  );
}

function DebugScreen() {
  const insets = useSafeAreaInsets();
  const [ip, setIp] = useState('');
  const [port, setPort] = useState('8890');
  const [room, setRoom] = useState('');
  const [hosts, setHosts] = useState<HostFoundEvent[]>([]);
  const [log, setLog] = useState<string[]>([]);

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
      }),
    [],
  );

  const run = (label: string, action: () => Promise<unknown>) => () =>
    action().then(
      result => append(`${label} ok ${result ? JSON.stringify(result) : ''}`),
      (e: Error) => append(`${label} failed: ${e.message}`),
    );

  return (
    <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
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
      <ScrollView style={styles.log}>
        {log.map((line, i) => (
          <Text key={i} style={styles.logLine}>
            {line}
          </Text>
        ))}
      </ScrollView>
    </View>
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
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#2563eb',
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: '600' },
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
  log: { flex: 1, marginTop: 4 },
  logLine: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: '#111',
    marginBottom: 2,
  },
});

export default App;
