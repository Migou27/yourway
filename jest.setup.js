process.env.RNTL_SKIP_DEPS_CHECK = 'true';

import React from 'react';
import { View } from 'react-native';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(() => jest.fn()),
  fetch: jest.fn(() =>
    Promise.resolve({ isConnected: true, isInternetReachable: true })
  ),
}));

jest.mock('react-native-safe-area-context', () => {
  const ReactLib = require('react');
  const { View: RNView } = require('react-native');
  return {
    SafeAreaProvider: ({ children }) =>
      ReactLib.createElement(RNView, null, children),
    SafeAreaView: ({ children, style }) =>
      ReactLib.createElement(RNView, { style }, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock('react-native-maps', () => {
  const ReactLib = require('react');
  const { View: RNView } = require('react-native');
  const MockMapView = (props) =>
    ReactLib.createElement(RNView, { testID: 'mock-map-view', ...props }, props.children);
  const MockMarker = (props) =>
    ReactLib.createElement(RNView, { testID: 'mock-map-marker', ...props });
  const MockCircle = (props) =>
    ReactLib.createElement(RNView, { testID: 'mock-map-circle', ...props });
  const MockPolyline = (props) =>
    ReactLib.createElement(RNView, { testID: 'mock-map-polyline', ...props });

  return {
    __esModule: true,
    default: MockMapView,
    Marker: MockMarker,
    Circle: MockCircle,
    Polyline: MockPolyline,
  };
});

jest.mock('@expo/vector-icons', () => {
  const ReactLib = require('react');
  const { Text: RNText } = require('react-native');
  return {
    Ionicons: ({ name }) => ReactLib.createElement(RNText, null, name),
  };
});

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('notif-id')),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(false)),
  getItemAsync: jest.fn(() => Promise.resolve(null)),
  setItemAsync: jest.fn(() => Promise.resolve()),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('expo-blur', () => {
  const ReactLib = require('react');
  const { View: RNView } = require('react-native');
  return {
    BlurView: (props) => ReactLib.createElement(RNView, props, props.children),
  };
});

jest.mock('expo-glass-effect', () => {
  const ReactLib = require('react');
  const { View: RNView } = require('react-native');
  return {
    GlassView: (props) => ReactLib.createElement(RNView, props, props.children),
    GlassContainer: (props) => ReactLib.createElement(RNView, props, props.children),
    isLiquidGlassAvailable: () => false,
    isGlassEffectAPIAvailable: () => false,
  };
});

jest.mock('expo-linear-gradient', () => {
  const ReactLib = require('react');
  const { View: RNView } = require('react-native');
  return {
    LinearGradient: (props) => ReactLib.createElement(RNView, props, props.children),
  };
});

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  ActivityType: { Fitness: 2 },
  getForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  getBackgroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  requestBackgroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  getLastKnownPositionAsync: jest.fn(() => Promise.resolve({ coords: { latitude: 48.8566, longitude: 2.3522 } })),
  getCurrentPositionAsync: jest.fn(() => Promise.resolve({ coords: { latitude: 48.8566, longitude: 2.3522 } })),
  watchPositionAsync: jest.fn(() => Promise.resolve({ remove: jest.fn() })),
  hasStartedLocationUpdatesAsync: jest.fn(() => Promise.resolve(false)),
  startLocationUpdatesAsync: jest.fn(() => Promise.resolve()),
  stopLocationUpdatesAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({}),
  Stack: { Screen: () => null },
  Tabs: { Screen: () => null },
}));

jest.mock('@expo-google-fonts/outfit', () => ({
  useFonts: () => [true],
  Outfit_600SemiBold: 'Outfit_600SemiBold',
  Outfit_700Bold: 'Outfit_700Bold',
  Outfit_800ExtraBold: 'Outfit_800ExtraBold',
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.0.0' } },
}));

jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn(() => Promise.resolve(false)),
}));
