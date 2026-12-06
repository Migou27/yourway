import '../src/services/locationTask';
import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Outfit_600SemiBold, Outfit_700Bold, Outfit_800ExtraBold } from '@expo-google-fonts/outfit';
import AppErrorBoundary, { ErrorFallbackView } from '../src/components/AppErrorBoundary';
import LaunchSplashOverlay from '../src/components/LaunchSplashOverlay';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { I18nProvider } from '../src/context/I18nContext';
import { AuthProvider } from '../src/context/AuthContext';
import { TrackingProvider } from '../src/context/TrackingContext';
import { useLiveActivitySync } from '../src/hooks/useLiveActivitySync';
import { subscribeToNotificationResponses } from '../src/services/notificationService';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

export function ErrorBoundary({ error, retry }) {
  return <ErrorFallbackView error={error} onRetry={retry} />;
}

function RootNavigation() {
  const { colors } = useTheme();
  const router = useRouter();
  useLiveActivitySync();

  useEffect(() => subscribeToNotificationResponses((url) => router.push(url)), [router]);

  return (
    <>
      <StatusBar style={colors.statusBarStyle} />
      <Stack
        initialRouteName="(tabs)"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false, presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  useFonts({ Outfit_600SemiBold, Outfit_700Bold, Outfit_800ExtraBold });

  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <ThemeProvider>
          <I18nProvider>
            <AuthProvider>
              <TrackingProvider>
                <RootNavigation />
                <LaunchSplashOverlay />
              </TrackingProvider>
            </AuthProvider>
          </I18nProvider>
        </ThemeProvider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}
