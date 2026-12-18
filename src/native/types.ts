export type ConnectionStateName =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'failed';

export interface ServerInfo {
  ip: string;
  port: number;
  roomId: string;
  serviceName: string;
}

export interface ServerStateEvent extends Partial<ServerInfo> {
  state: 'started' | 'stopped';
}

export interface HostFoundEvent {
  name: string;
  ip: string;
  port: number;
  roomId: string;
}

export interface HostLostEvent {
  name: string;
}

export interface ConnectionStateEvent {
  state: ConnectionStateName;
  attempt?: number;
  peerName?: string;
}

export interface ErrorEvent {
  code: string;
  message: string;
}

export type CallStateName =
  | 'ringing'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export type Facing = 'front' | 'back';

export interface IncomingCallEvent {
  peerName: string;
  ip?: string;
}

export interface CallStateEvent {
  state: CallStateName;
}

export interface CallRejectedEvent {
  reason?: string;
}

export interface CallEndedEvent {
  reason: string;
}

export interface MediaStateEvent {
  mic: boolean;
  camera: boolean;
  facing: Facing;
  remoteVideo: boolean;
}

export interface PeerCallEventMap {
  serverState: ServerStateEvent;
  hostFound: HostFoundEvent;
  hostLost: HostLostEvent;
  connectionState: ConnectionStateEvent;
  error: ErrorEvent;
  incomingCall: IncomingCallEvent;
  callAccepted: Record<string, never>;
  callRejected: CallRejectedEvent;
  callState: CallStateEvent;
  callEnded: CallEndedEvent;
  mediaState: MediaStateEvent;
}

export type PeerCallHandlers = {
  [K in keyof PeerCallEventMap]?: (payload: PeerCallEventMap[K]) => void;
};

export interface PeerCallNativeModule {
  startLocalServer(): Promise<ServerInfo>;
  stopLocalServer(): Promise<void>;
  startDiscovery(): Promise<void>;
  stopDiscovery(): Promise<void>;
  connectToHost(ip: string, port: number, roomId: string): Promise<void>;
  disconnect(): Promise<void>;
  startLocalPreview(): Promise<void>;
  stopLocalPreview(): Promise<void>;
  startVideoCall(): Promise<void>;
  acceptCall(): Promise<void>;
  rejectCall(): Promise<void>;
  endCall(): Promise<void>;
  switchCamera(): Promise<Facing>;
  toggleMicrophone(): Promise<MediaStateEvent>;
  toggleCamera(): Promise<MediaStateEvent>;
}
