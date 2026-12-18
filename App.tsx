/**
 * @format
 */

import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useNativeEvents } from './src/hooks/useNativeEvents';
import { RootNavigator } from './src/navigation/RootNavigator';

function App() {
  useNativeEvents();

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <RootNavigator />
    </SafeAreaProvider>
  );
}

export default App;
