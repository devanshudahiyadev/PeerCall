import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type PermissionsNext = 'HostLobby' | 'Back';

export type RootStackParamList = {
  Home: undefined;
  HostLobby: undefined;
  Join: undefined;
  ClientRoom: undefined;
  OutgoingCall: undefined;
  IncomingCall: undefined;
  InCall: undefined;
  /** unavailable: permissions look granted but native could not use the camera/microphone. */
  Permissions: { next: PermissionsNext; unavailable?: boolean };
};

export type ScreenProps<T extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, T>;
