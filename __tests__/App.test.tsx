/**
 * @format
 */

import { useCallStore } from '../src/store/callStore';
import { getCallPhase } from '../src/utils/callPhase';
import { endReasonNotice } from '../src/utils/labels';
import {
  formatDuration,
  hostDisplayName,
  initialsOf,
} from '../src/utils/format';
import {
  formatRoomId,
  isValidIp,
  isValidPort,
  isValidRoomId,
} from '../src/utils/validation';

describe('validation', () => {
  test('formats room ids as XXX-XXX', () => {
    expect(formatRoomId('k7m42q')).toBe('K7M-42Q');
    expect(formatRoomId('k7m-')).toBe('K7M');
    expect(formatRoomId('k7m42q99')).toBe('K7M-42Q');
  });

  test('validates room ids against the host alphabet', () => {
    expect(isValidRoomId('K7M-42Q')).toBe(true);
    expect(isValidRoomId('K7M42Q')).toBe(false);
    expect(isValidRoomId('K7O-42Q')).toBe(false); // O is not in the alphabet
  });

  test('validates IPv4 and ports', () => {
    expect(isValidIp('192.168.1.24')).toBe(true);
    expect(isValidIp('256.1.1.1')).toBe(false);
    expect(isValidIp('192.168.1')).toBe(false);
    expect(isValidPort('8890')).toBe(true);
    expect(isValidPort('0')).toBe(false);
    expect(isValidPort('65536')).toBe(false);
    expect(isValidPort('88a')).toBe(false);
  });
});

describe('format and labels', () => {
  test('helpers', () => {
    expect(formatDuration(134)).toBe('02:14');
    expect(initialsOf('Redmi Note 12')).toBe('RN');
    expect(initialsOf('Pixel 7')).toBe('P7');
    expect(hostDisplayName('PeerCall · Pixel 7')).toBe('Pixel 7');
  });

  test('call end reasons map to messages', () => {
    expect(endReasonNotice('hangup').text).toBe('Call ended');
    expect(endReasonNotice('remote_hangup').text).toBe('Call ended');
    expect(endReasonNotice('declined').text).toBe('Call declined');
    expect(endReasonNotice('network_lost').text).toBe(
      'Call dropped — connection lost',
    );
    expect(endReasonNotice('something_else').text).toBe('Call ended');
  });

  test('call phase drives the call screens', () => {
    expect(getCallPhase('idle', false)).toBe('none');
    expect(getCallPhase('idle', true)).toBe('incoming');
    expect(getCallPhase('ringing', false)).toBe('outgoing');
    expect(getCallPhase('reconnecting', false)).toBe('active');
  });
});

describe('callStore', () => {
  beforeEach(() => useCallStore.getState().reset());

  test('dedupes discovered hosts by name', () => {
    const { applyHostFound, applyHostLost } = useCallStore.getState();
    applyHostFound({
      name: 'PeerCall · A',
      ip: '192.168.1.2',
      port: 8890,
      roomId: 'AAA-AAA',
    });
    applyHostFound({
      name: 'PeerCall · A',
      ip: '192.168.1.3',
      port: 8891,
      roomId: 'AAA-AAA',
    });
    applyHostFound({
      name: 'PeerCall · B',
      ip: '192.168.1.4',
      port: 8890,
      roomId: 'BBB-BBB',
    });
    expect(useCallStore.getState().hosts).toHaveLength(2);
    expect(
      useCallStore.getState().hosts.find(h => h.name === 'PeerCall · A')?.ip,
    ).toBe('192.168.1.3');
    applyHostLost('PeerCall · A');
    expect(useCallStore.getState().hosts).toHaveLength(1);
  });

  test('call ended resets the call and leaves a notice', () => {
    const store = useCallStore.getState();
    store.applyCallState({ state: 'connected' });
    store.applyCallEnded({ reason: 'network_lost' });
    const state = useCallStore.getState();
    expect(state.callState).toBe('idle');
    expect(state.notice?.text).toBe('Call dropped — connection lost');
  });

  test('an incoming call clears once the call state moves on', () => {
    const store = useCallStore.getState();
    store.applyIncomingCall({ peerName: 'I2127', ip: '192.168.1.8' });
    expect(useCallStore.getState().incoming?.peerName).toBe('I2127');
    store.applyCallState({ state: 'connecting' });
    expect(useCallStore.getState().incoming).toBeNull();
  });
});
