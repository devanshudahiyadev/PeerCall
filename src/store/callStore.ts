import { create } from 'zustand';
import type {
  CallStateName,
  ConnectionStateName,
  ErrorEvent,
  HostFoundEvent,
  IncomingCallEvent,
  MediaStateEvent,
  ServerStateEvent,
  ServerInfo,
  CallEndedEvent,
  CallRejectedEvent,
  CallStateEvent,
  ConnectionStateEvent,
} from '../native/types';
import { endReasonNotice, type Notice } from '../utils/labels';

export type Role = 'host' | 'client' | null;
export type ConnectionState = ConnectionStateName | 'idle';
export type CallState = CallStateName | 'idle';

export interface ClientTarget {
  ip: string;
  port: number;
  roomId: string;
}

const INITIAL_MEDIA: MediaStateEvent = {
  mic: true,
  camera: true,
  facing: 'front',
  remoteVideo: true,
};

interface CallStore {
  role: Role;
  server: ServerInfo | null;
  hosts: HostFoundEvent[];
  clientTarget: ClientTarget | null;
  connectionState: ConnectionState;
  attempt: number | null;
  peerName: string | null;
  callState: CallState;
  incoming: IncomingCallEvent | null;
  media: MediaStateEvent;
  lastError: ErrorEvent | null;
  notice: Notice | null;

  // UI actions
  setRole: (role: Role) => void;
  setClientTarget: (target: ClientTarget | null) => void;
  clearError: () => void;
  clearNotice: () => void;
  reset: () => void;

  // Written only by useNativeEvents
  applyServerState: (event: ServerStateEvent) => void;
  applyHostFound: (host: HostFoundEvent) => void;
  applyHostLost: (name: string) => void;
  applyConnectionState: (event: ConnectionStateEvent) => void;
  applyIncomingCall: (event: IncomingCallEvent) => void;
  applyCallState: (event: CallStateEvent) => void;
  applyCallRejected: (event: CallRejectedEvent) => void;
  applyCallEnded: (event: CallEndedEvent) => void;
  applyMediaState: (event: MediaStateEvent) => void;
  applyError: (error: ErrorEvent) => void;
}

const INITIAL_STATE = {
  role: null,
  server: null,
  hosts: [],
  clientTarget: null,
  connectionState: 'idle',
  attempt: null,
  peerName: null,
  callState: 'idle',
  incoming: null,
  media: INITIAL_MEDIA,
  lastError: null,
} satisfies Partial<CallStore>;

export const useCallStore = create<CallStore>(set => ({
  ...INITIAL_STATE,
  notice: null,

  setRole: role => set({ role }),
  setClientTarget: clientTarget => set({ clientTarget }),
  clearError: () => set({ lastError: null }),
  clearNotice: () => set({ notice: null }),
  reset: () => set(INITIAL_STATE),

  applyServerState: ({ state, ip, port, roomId, serviceName }) =>
    set({
      server:
        state === 'started' && ip && port && roomId
          ? { ip, port, roomId, serviceName: serviceName ?? '' }
          : null,
    }),

  applyHostFound: host =>
    set(s => ({ hosts: [...s.hosts.filter(h => h.name !== host.name), host] })),

  applyHostLost: name =>
    set(s => ({ hosts: s.hosts.filter(h => h.name !== name) })),

  applyConnectionState: ({ state, attempt, peerName }) =>
    set(s => ({
      connectionState: state,
      attempt: attempt ?? null,
      peerName: peerName ?? s.peerName,
      lastError: state === 'connected' ? null : s.lastError,
    })),

  applyIncomingCall: incoming => set({ incoming }),

  applyCallState: ({ state }) => set({ callState: state, incoming: null }),

  applyCallRejected: ({ reason }) =>
    set({ callState: 'idle', notice: endReasonNotice(reason) }),

  applyCallEnded: ({ reason }) =>
    set({
      callState: 'idle',
      incoming: null,
      media: INITIAL_MEDIA,
      notice: endReasonNotice(reason),
    }),

  applyMediaState: media => set({ media }),

  applyError: lastError => set({ lastError }),
}));
