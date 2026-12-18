import type { ScreenProps } from '../../navigation/types';
import { InCallView } from './InCallView';
import { useInCall } from './useInCall';

export function InCallScreen(_: ScreenProps<'InCall'>) {
  const call = useInCall();
  return (
    <InCallView
      peerName={call.peerName}
      duration={call.duration}
      media={call.media}
      status={call.status}
      connecting={call.connecting}
      bannerText={call.bannerText}
      onToggleMic={call.toggleMic}
      onToggleCamera={call.toggleCamera}
      onSwitchCamera={call.switchCamera}
      onEnd={call.endCall}
    />
  );
}
