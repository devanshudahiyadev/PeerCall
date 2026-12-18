import { useState } from 'react';
import { StatusBar, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { Banner } from '../../components/Banner';
import { CallControl } from '../../components/CallControl';
import { Icon } from '../../components/Icon';
import { StatusPill } from '../../components/StatusPill';
import { PeerCallVideoView } from '../../native/PeerCallVideoView';
import type { MediaStateEvent } from '../../native/types';
import { colors, spacing } from '../../theme/tokens';
import type { PillStatus } from '../../utils/labels';
import { styles } from './InCall.styles';

interface InCallViewProps {
  peerName: string;
  duration: string;
  media: MediaStateEvent;
  status: PillStatus;
  connecting: boolean;
  bannerText: string | null;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onSwitchCamera: () => void;
  onEnd: () => void;
}

export function InCallView(props: InCallViewProps) {
  const insets = useSafeAreaInsets();
  const { media } = props;
  const [topBarHeight, setTopBarHeight] = useState(0);
  const reconnecting = props.status === 'reconnecting';

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      {media.remoteVideo ? (
        <PeerCallVideoView stream="remote" style={styles.remote} />
      ) : (
        <View style={styles.remoteOff}>
          <Avatar name={props.peerName} />
          <Text style={styles.remoteOffText}>
            {props.peerName}'s camera is off
          </Text>
        </View>
      )}
      {reconnecting ? <View pointerEvents="none" style={styles.dim} /> : null}

      <View
        style={[styles.topBar, { paddingTop: insets.top + spacing[4] }]}
        onLayout={e => setTopBarHeight(e.nativeEvent.layout.height)}
      >
        <View style={styles.topRow}>
          <View>
            <Text style={styles.name}>{props.peerName}</Text>
            <Text style={styles.timer}>
              {props.connecting ? 'Connecting…' : props.duration}
            </Text>
          </View>
          <StatusPill
            borderless
            status={props.status}
            label={props.connecting ? 'Connecting…' : undefined}
          />
        </View>
        {props.bannerText ? (
          <Banner text={props.bannerText} tone="warning" />
        ) : null}
      </View>

      <View style={[styles.localBox, { top: topBarHeight + spacing[4] }]}>
        {media.camera ? (
          <PeerCallVideoView
            stream="local"
            mirror={media.facing === 'front'}
            style={styles.localVideo}
          />
        ) : (
          <View style={styles.localOff}>
            <Icon name="videoOff" color={colors.inkMuted} />
            <Text style={styles.localOffText}>Camera off</Text>
          </View>
        )}
      </View>

      <View
        style={[styles.controls, { paddingBottom: insets.bottom + spacing[4] }]}
      >
        <CallControl
          variant={media.mic ? 'on' : 'off'}
          icon={media.mic ? 'mic' : 'micOff'}
          accessibilityLabel={
            media.mic ? 'Mute microphone' : 'Unmute microphone'
          }
          onPress={props.onToggleMic}
        />
        <CallControl
          variant={media.camera ? 'on' : 'off'}
          icon={media.camera ? 'video' : 'videoOff'}
          accessibilityLabel={
            media.camera ? 'Turn camera off' : 'Turn camera on'
          }
          onPress={props.onToggleCamera}
        />
        <CallControl
          icon="switchCamera"
          accessibilityLabel="Switch camera"
          disabled={!media.camera}
          onPress={props.onSwitchCamera}
        />
        <CallControl
          variant="danger"
          icon="callEnd"
          accessibilityLabel="End call"
          onPress={props.onEnd}
        />
      </View>
    </View>
  );
}
