import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type PermissionsNext = 'HostLobby' | 'ClientRoom';

export type RootStackParamList = {
  Home: undefined;
  HostLobby: undefined;
  Join: undefined;
  ClientRoom: undefined;
  OutgoingCall: undefined;
  IncomingCall: undefined;
  InCall: undefined;
  Permissions: { next: PermissionsNext };
};

export type ScreenProps<T extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, T>;
