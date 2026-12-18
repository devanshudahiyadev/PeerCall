import { requireNativeComponent, type ViewProps } from 'react-native';

export interface PeerCallVideoViewProps extends ViewProps {
  stream: 'local' | 'remote';
  mirror?: boolean;
  scaleType?: 'cover' | 'contain';
}

export const PeerCallVideoView =
  requireNativeComponent<PeerCallVideoViewProps>('PeerCallVideoView');
