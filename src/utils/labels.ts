import type { ErrorEvent } from '../native/types';

export type PillStatus =
  | 'waiting'
  | 'scanning'
  | 'connected'
  | 'reconnecting'
  | 'disconnected';
export type Tone = 'accent' | 'warning' | 'danger';

export const PILL_LABELS: Record<PillStatus, string> = {
  waiting: 'Waiting',
  scanning: 'Scanning',
  connected: 'Connected',
  reconnecting: 'Reconnecting…',
  disconnected: 'Disconnected',
};

export const PILL_TONES: Record<PillStatus, Tone> = {
  waiting: 'warning',
  scanning: 'warning',
  connected: 'accent',
  reconnecting: 'warning',
  disconnected: 'danger',
};

export interface Notice {
  text: string;
  tone: 'neutral' | 'danger';
}

const ENDED_NOTICES: Record<string, Notice> = {
  hangup: { text: 'Call ended', tone: 'neutral' },
  remote_hangup: { text: 'Call ended', tone: 'neutral' },
  declined: { text: 'Call declined', tone: 'neutral' },
  network_lost: { text: 'Call dropped — connection lost', tone: 'danger' },
};

export const endReasonNotice = (reason?: string): Notice =>
  ENDED_NOTICES[reason ?? ''] ?? ENDED_NOTICES.hangup;

const ERROR_MESSAGES: Record<string, string> = {
  wrong_room: 'Wrong room ID. Check it on the host and try again.',
  room_busy: 'That host already has someone connected.',
  connect_failed:
    'Could not reach the host. Check the address and that both phones share a network.',
  no_network: 'Not connected to Wi-Fi or a hotspot.',
  PERMISSION_DENIED:
    'Camera or microphone is not available. Check permissions and that no other app is using the camera.',
};

export const errorMessage = (error: ErrorEvent): string =>
  ERROR_MESSAGES[error.message] ?? ERROR_MESSAGES[error.code] ?? error.message;

export const PERMISSION_LABELS = {
  camera: 'Camera',
  microphone: 'Microphone',
} as const;
