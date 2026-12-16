import { PushNotifications } from '@capacitor/push-notifications';
import { Capacitor } from '@capacitor/core';
import api from '../../api/axios';

const PUSH_TOKEN_KEY = 'liftlyPushToken';
let listenersInitialized = false;

export const getStoredPushToken = () => {
  return localStorage.getItem(PUSH_TOKEN_KEY);
};

export const clearStoredPushToken = () => {
  localStorage.removeItem(PUSH_TOKEN_KEY);
};

export const registerPushToken = async () => {
  if (!Capacitor.isNativePlatform()) {
    console.log('Push notifications are only supported on mobile devices via Capacitor.');
    return;
  }

  try {
    let permStatus = await PushNotifications.checkPermissions();

    if (permStatus.receive === 'prompt') {
      permStatus = await PushNotifications.requestPermissions();
    }

    if (permStatus.receive !== 'granted') {
      console.warn('User denied permission for push notifications.');
      return;
    }

    // Registrera lyssnarna bara en gång så vi inte får dubletter
    if (!listenersInitialized) {
      listenersInitialized = true;

      PushNotifications.addListener('registration', async (token) => {
        // Logga inte själva råa push-tokenen i konsolen
        console.log('Push token received.');

        if (token?.value) {
          localStorage.setItem(PUSH_TOKEN_KEY, token.value);
        }

        const storedUser = JSON.parse(localStorage.getItem('currentUser'));
        const authToken = storedUser?.token;

        if (!authToken) {
          console.log('No user logged in, saving token later.');
          return;
        }

        try {
          await api.post(
            '/users/save-push-token',
            {
              token: token.value,
              platform: Capacitor.getPlatform()
            },
            {
              headers: { Authorization: `Bearer ${authToken}` }
            }
          );
          console.log('Push token successfully saved on the server!');
        } catch (error) {
          console.error('Failed to send push token to the server:', error);
        }
      });

      PushNotifications.addListener('registrationError', (error) => {
        console.error('Error registering for push notifications:', error);
      });

      PushNotifications.addListener('pushNotificationReceived', (notification) => {
        console.log('Push notification received in app:', notification);
      });

      PushNotifications.addListener('pushNotificationActionPerformed', (notification) => {
        console.log('User clicked the push notification:', notification);
      });
    }

    // Begär/uppdatera token hos FCM/APNS
    await PushNotifications.register();
  } catch (error) {
    console.error('Error initializing push notifications:', error);
  }
};