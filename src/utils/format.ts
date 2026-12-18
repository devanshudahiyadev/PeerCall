import { SERVICE_NAME_PREFIX } from './constants';

export const formatDuration = (totalSeconds: number): string => {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(
    2,
    '0',
  )}`;
};

/** "Redmi Note 12" → "RN", "Pixel 7" → "P7", "I2127" → "I2". */
export const initialsOf = (name: string): string => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters =
    words.length > 1
      ? `${words[0][0]}${words[1][0]}`
      : (words[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
};

/** NSD service names look like "PeerCall · Pixel 7"; show just the device. */
export const hostDisplayName = (serviceName: string): string =>
  serviceName.startsWith(SERVICE_NAME_PREFIX)
    ? serviceName.slice(SERVICE_NAME_PREFIX.length)
    : serviceName;

export const formatAddress = (ip: string, port: number): string =>
  `${ip}:${port}`;
