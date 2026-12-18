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

export interface PeerCallEventMap {
  serverState: ServerStateEvent;
  hostFound: HostFoundEvent;
  hostLost: HostLostEvent;
  connectionState: ConnectionStateEvent;
  error: ErrorEvent;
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
}
