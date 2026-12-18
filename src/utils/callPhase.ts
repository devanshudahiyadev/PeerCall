import type { RootStackParamList } from '../navigation/types';
import type { CallState } from '../store/callStore';

export type CallPhase = 'none' | 'incoming' | 'outgoing' | 'active';

export const getCallPhase = (
  callState: CallState,
  hasIncoming: boolean,
): CallPhase => {
  if (callState === 'ringing') return 'outgoing';
  if (
    callState === 'connecting' ||
    callState === 'connected' ||
    callState === 'reconnecting'
  ) {
    return 'active';
  }
  return hasIncoming ? 'incoming' : 'none';
};

export const CALL_ROUTE_BY_PHASE: Record<
  CallPhase,
  keyof RootStackParamList | null
> = {
  none: null,
  incoming: 'IncomingCall',
  outgoing: 'OutgoingCall',
  active: 'InCall',
};

export const CALL_ROUTES: (keyof RootStackParamList)[] = [
  'IncomingCall',
  'OutgoingCall',
  'InCall',
];
