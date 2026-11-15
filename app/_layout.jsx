import '../src/services/locationTask';
import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { I18nProvider } from '../src/context/I18nContext';
import { AuthProvider } from '../src/context/AuthContext';
import { TrackingProvider, useTracking } from '../src/context/TrackingContext';

function RootNavigation() {
  const { hasCompletedOnboarding, isStorageHydrated } = useTracking();
  const { colors } = useTheme();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!isStorageHydrated) {
      return;
    }
    const currentRoute = segments[0];

    if (!hasCompletedOnboarding && currentRoute !== 'onboarding') {
      router.replace('/onboarding');
    }
  }, [hasCompletedOnboarding, isStorageHydrated, segments]);

  return (
    <>
      <StatusBar style={colors.statusBarStyle} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="onboarding"
          options={{
            headerShown: false,
            presentation: 'fullScreenModal',
          }}
        />
        <Stack.Screen
          name="(auth)"
          options={{
            headerShown: false,
            presentation: 'modal',
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <AuthProvider>
            <TrackingProvider>
              <RootNavigation />
            </TrackingProvider>
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
