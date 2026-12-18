import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, PermissionsAndroid } from 'react-native';
import {
  INITIAL_PERMISSIONS,
  PERMISSION_IDS,
  hasCallPermissions,
  requestedKeys,
  toStatus,
  type PermissionKey,
  type PermissionStatuses,
} from '../utils/permissions';

export interface PermissionsApi {
  statuses: PermissionStatuses;
  /** Camera and microphone granted. */
  granted: boolean;
  /** Prompts for everything missing; resolves true when camera and microphone end up granted. */
  request: () => Promise<boolean>;
  refresh: () => Promise<void>;
}

export function usePermissions(): PermissionsApi {
  const [statuses, setStatuses] =
    useState<PermissionStatuses>(INITIAL_PERMISSIONS);
  // Android reports "denied" and "blocked" the same way on check(), so remember blocked ones.
  const blocked = useRef(new Set<PermissionKey>());

  const refresh = useCallback(async () => {
    const next = { ...INITIAL_PERMISSIONS };
    for (const key of requestedKeys()) {
      const granted = await PermissionsAndroid.check(PERMISSION_IDS[key]);
      next[key] = granted
        ? 'granted'
        : blocked.current.has(key)
        ? 'blocked'
        : 'denied';
    }
    setStatuses(next);
  }, []);

  const request = useCallback(async () => {
    const keys = requestedKeys();
    const results = await PermissionsAndroid.requestMultiple(
      keys.map(key => PERMISSION_IDS[key]),
    );
    const next = { ...INITIAL_PERMISSIONS };
    for (const key of keys) {
      next[key] = toStatus(results[PERMISSION_IDS[key]]);
      if (next[key] === 'blocked') blocked.current.add(key);
    }
    setStatuses(next);
    return hasCallPermissions(next);
  }, []);

  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  return { statuses, granted: hasCallPermissions(statuses), request, refresh };
}
