import { ROOM_ID_ALPHABET, ROOM_ID_LENGTH } from './constants';

const ROOM_ID_PATTERN = new RegExp(
  `^[${ROOM_ID_ALPHABET}]{3}-[${ROOM_ID_ALPHABET}]{3}$`,
);
const IPV4_PATTERN =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

/** Uppercases, drops anything that is not a letter or digit and inserts the dash: ABC123 → ABC-123. */
export const formatRoomId = (input: string): string => {
  const chars = input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_ID_LENGTH);
  return chars.length > 3 ? `${chars.slice(0, 3)}-${chars.slice(3)}` : chars;
};

export const isValidRoomId = (value: string): boolean =>
  ROOM_ID_PATTERN.test(value);

export const isValidIp = (value: string): boolean => IPV4_PATTERN.test(value);

export const isValidPort = (value: string): boolean => {
  const port = Number(value);
  return /^\d+$/.test(value) && port >= 1 && port <= 65535;
};
