/**
 * Push notification service — Expo Notifications + FCM registration.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { patientAPI } from './api';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Register for LOCAL notifications only.
 * Remote push tokens (FCM) are NOT supported in Expo Go SDK 53+,
 * so we skip getExpoPushTokenAsync entirely.
 */
export async function registerForPushNotifications() {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.warn('Notification permission not granted');
      return null;
    }

    // Android-specific notification channel (local only)
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('medication-reminders', {
        name: 'Medication Reminders',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#6c5ce7',
        sound: 'default',
      });
    }

    console.log('✅ Local notifications registered successfully');
    return 'local-only';
  } catch (error) {
    console.warn('Notification setup warning:', error.message);
    return null;
  }
}

/**
 * Update the FCM token on the backend for a patient.
 */
export async function updateFCMToken(patientId, token) {
  try {
    await patientAPI.update(patientId, { fcm_token: token });
    console.log('FCM token updated on backend');
  } catch (error) {
    console.error('Failed to update FCM token:', error);
  }
}

/**
 * Add a notification received listener.
 */
export function addNotificationReceivedListener(callback) {
  return Notifications.addNotificationReceivedListener(callback);
}

/**
 * Add a notification response (tap) listener.
 */
export function addNotificationResponseListener(callback) {
  return Notifications.addNotificationResponseReceivedListener(callback);
}
