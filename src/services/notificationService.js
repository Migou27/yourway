import * as Notifications from 'expo-notifications';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
} catch (_err) {
  // Ignore handler setup error in Jest or unsupported environments
}

/**
 * Demande la permission d'envoyer des notifications locales sur iOS.
 * @returns {Promise<boolean>}
 */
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
 * Envoie une notification locale informant du changement d'état du suivi.
 * @param {string} title
 * @param {string} body
 */
export async function sendLocalTrackingNotification(title, body) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
      },
      trigger: null,
    });
  } catch (_err) {
    // Ignore notification scheduling error in simulator/test
  }
}
