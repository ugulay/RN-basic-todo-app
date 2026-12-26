import React from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { UnlockToast } from './src/components/UnlockToast';
import { RootStack } from './src/navigation';
import { MigrationGate } from './src/state/MigrationGate';
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';

function Root() {
  const { colors, scheme } = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <>
      <StatusBar
        barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'}
      />
      <MigrationGate>
        <NavigationContainer
          theme={{
            ...base,
            colors: {
              ...base.colors,
              background: colors.bg,
              card: colors.bg,
              text: colors.ink,
            },
          }}
        >
          <RootStack />
        </NavigationContainer>
        <UnlockToast />
      </MigrationGate>
    </>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          <Root />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
