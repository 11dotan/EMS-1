import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { authService } from '../services/auth.service';
import { fmtMinutes, fmtTime } from './time';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export const showClockNotification = async (
  action: 'clocked_in' | 'clocked_out',
  minutesWorked?: number,
  clockInTime?: string,
) => {
  if (Platform.OS === 'web') return;
  const title = action === 'clocked_in' ? 'Clocked In' : 'Clocked Out';
  let body: string;
  if (action === 'clocked_in') {
    body = `You clocked in at ${fmtTime(new Date().toISOString())}`;
  } else {
    const dur = minutesWorked != null ? fmtMinutes(minutesWorked) : '';
    const since = clockInTime ? ` (since ${fmtTime(clockInTime)})` : '';
    body = `You clocked out${since}${dur ? ` · ${dur} this session` : ''}`;
  }
  await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: true },
    trigger: null,
  });
};

export const registerForPushNotifications = async (): Promise<void> => {
  // Web push requires HTTPS + service worker setup — skip for now, native only
  if (Platform.OS === 'web') return;
  if (!Device.isDevice) return; // skip on simulator/emulator

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return; // user declined

  const token = (await Notifications.getExpoPushTokenAsync()).data;
  await authService.savePushToken(token).catch(() => null); // best-effort
};
