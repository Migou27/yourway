import * as Notifications from 'expo-notifications';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
} catch (_err) {}

export async function getNotificationPermissionStatus() {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted';
  } catch (_err) {
    return false;
  }
}

export async function requestNotificationPermissions() {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    return finalStatus === 'granted';
  } catch (_err) {
    return false;
  }
}

/**
 * Envoie une notification locale avec une route cible (`data.url`) pour ouvrir
 * directement le bon onglet au clic (Notion 94).
 */
export async function sendLocalTrackingNotification(title, body, targetUrl = '/(tabs)') {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: { url: targetUrl },
      },
      trigger: null,
    });
  } catch (_err) {}
}

export function subscribeToNotificationResponses(onNavigate) {
  if (typeof Notifications.addNotificationResponseReceivedListener !== 'function') {
    return () => {};
  }
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const url = response?.notification?.request?.content?.data?.url;
    if (typeof url === 'string' && url.startsWith('/') && typeof onNavigate === 'function') {
      onNavigate(url);
    }
  });
  return () => {
    if (sub && typeof sub.remove === 'function') sub.remove();
  };
}
