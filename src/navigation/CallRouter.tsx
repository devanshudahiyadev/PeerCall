import { StackActions } from '@react-navigation/native';
import { useEffect } from 'react';
import { useCallStore } from '../store/callStore';
import {
  CALL_ROUTE_BY_PHASE,
  CALL_ROUTES,
  getCallPhase,
} from '../utils/callPhase';
import { navigationRef } from './navigationRef';

/**
 * Keeps the call screens in step with the store: incoming → IncomingCall, ringing → OutgoingCall,
 * connecting/connected/reconnecting → InCall. When the call is over the call screen is popped, which
 * leaves the lobby or room underneath. Renders nothing.
 */
export function CallRouter({ ready }: { ready: boolean }) {
  const callState = useCallStore(s => s.callState);
  const hasIncoming = useCallStore(s => s.incoming !== null);
  const phase = getCallPhase(callState, hasIncoming);

  useEffect(() => {
    if (!ready || !navigationRef.isReady()) return;
    const current = navigationRef.getCurrentRoute()?.name;
    const target = CALL_ROUTE_BY_PHASE[phase];
    const onCallScreen = !!current && CALL_ROUTES.includes(current as never);

    if (!target) {
      if (onCallScreen && navigationRef.canGoBack()) navigationRef.goBack();
    } else if (current !== target) {
      if (onCallScreen) {
        navigationRef.dispatch(StackActions.replace(target));
      } else {
        navigationRef.navigate(target as 'InCall');
      }
    }
  }, [phase, ready]);

  return null;
}
