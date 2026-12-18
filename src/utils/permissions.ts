import { PermissionsAndroid, Platform, type Permission } from 'react-native';
import { NOTIFICATIONS_MIN_API } from './constants';

export type PermissionKey = 'camera' | 'microphone' | 'notifications';
export type PermissionStatus = 'unknown' | 'granted' | 'denied' | 'blocked';
export type PermissionStatuses = Record<PermissionKey, PermissionStatus>;

export const PERMISSION_IDS: Record<PermissionKey, Permission> = {
  camera: PermissionsAndroid.PERMISSIONS.CAMERA,
  microphone: PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  notifications: PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
};

export const INITIAL_PERMISSIONS: PermissionStatuses = {
  camera: 'unknown',
  microphone: 'unknown',
  notifications: 'unknown',
};

export const needsNotificationPermission = (): boolean =>
  Platform.OS === 'android' &&
  Number(Platform.Version) >= NOTIFICATIONS_MIN_API;

export const requestedKeys = (): PermissionKey[] =>
  needsNotificationPermission()
    ? ['camera', 'microphone', 'notifications']
    : ['camera', 'microphone'];

export const toStatus = (result: string): PermissionStatus => {
  if (result === PermissionsAndroid.RESULTS.GRANTED) return 'granted';
  if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return 'blocked';
  return 'denied';
};

export const hasCallPermissions = (statuses: PermissionStatuses): boolean =>
  statuses.camera === 'granted' && statuses.microphone === 'granted';
