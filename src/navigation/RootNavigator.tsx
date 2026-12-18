import {
  NavigationContainer,
  DarkTheme,
  type Theme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useState } from 'react';
import { ClientRoomScreen } from '../features/ClientRoom/ClientRoomScreen';
import { HomeScreen } from '../features/Home/HomeScreen';
import { HostLobbyScreen } from '../features/HostLobby/HostLobbyScreen';
import { InCallScreen } from '../features/InCall/InCallScreen';
import { IncomingCallScreen } from '../features/IncomingCall/IncomingCallScreen';
import { JoinScreen } from '../features/Join/JoinScreen';
import { OutgoingCallScreen } from '../features/OutgoingCall/OutgoingCallScreen';
import { PermissionsScreen } from '../features/Permissions/PermissionsScreen';
import { colors } from '../theme/tokens';
import { CallRouter } from './CallRouter';
import { navigationRef } from './navigationRef';
import { ToastHost } from './ToastHost';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const theme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.bg,
    text: colors.ink,
    border: colors.border,
    primary: colors.accent,
  },
};

const callScreenOptions = { gestureEnabled: false, animation: 'fade' } as const;

export function RootNavigator() {
  const [ready, setReady] = useState(false);

  return (
    <>
      <NavigationContainer
        ref={navigationRef}
        theme={theme}
        onReady={() => setReady(true)}
      >
        <Stack.Navigator
          initialRouteName="Home"
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="HostLobby" component={HostLobbyScreen} />
          <Stack.Screen name="Join" component={JoinScreen} />
          <Stack.Screen name="ClientRoom" component={ClientRoomScreen} />
          <Stack.Screen name="Permissions" component={PermissionsScreen} />
          <Stack.Screen
            name="OutgoingCall"
            component={OutgoingCallScreen}
            options={callScreenOptions}
          />
          <Stack.Screen
            name="IncomingCall"
            component={IncomingCallScreen}
            options={callScreenOptions}
          />
          <Stack.Screen
            name="InCall"
            component={InCallScreen}
            options={callScreenOptions}
          />
        </Stack.Navigator>
        <CallRouter ready={ready} />
      </NavigationContainer>
      <ToastHost />
    </>
  );
}
