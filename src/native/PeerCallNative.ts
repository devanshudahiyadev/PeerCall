import { NativeEventEmitter, NativeModules } from 'react-native';
import type {
  PeerCallEventMap,
  PeerCallHandlers,
  PeerCallNativeModule,
} from './types';

const native = NativeModules.PeerCall as PeerCallNativeModule;
const emitter = new NativeEventEmitter(NativeModules.PeerCall);

const EVENTS: (keyof PeerCallEventMap)[] = [
  'serverState',
  'hostFound',
  'hostLost',
  'connectionState',
  'error',
];

export const PeerCall: PeerCallNativeModule = {
  startLocalServer: () => native.startLocalServer(),
  stopLocalServer: () => native.stopLocalServer(),
  startDiscovery: () => native.startDiscovery(),
  stopDiscovery: () => native.stopDiscovery(),
  connectToHost: (ip, port, roomId) => native.connectToHost(ip, port, roomId),
  disconnect: () => native.disconnect(),
};

/** Subscribes the given handlers; the returned function removes all of them. */
export function subscribe(handlers: PeerCallHandlers): () => void {
  const subscriptions = EVENTS.flatMap(name => {
    const handler = handlers[name] as ((payload: unknown) => void) | undefined;
    return handler ? [emitter.addListener(`PeerCall:${name}`, handler)] : [];
  });
  return () => subscriptions.forEach(s => s.remove());
}
