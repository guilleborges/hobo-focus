// Local notifications ("time's up" messages). Local only: works in Expo Go on Android.
// Every function here fails silently, so a missing permission never breaks the timer.

import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';

const CHANNEL = 'timer';

// If the app is open, don't show a banner: the in-app reward pops up instead.
export function setupNotifications() {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => {
        const inApp = AppState.currentState === 'active';
        return { shouldShowBanner: !inApp, shouldShowList: !inApp, shouldPlaySound: false, shouldSetBadge: false };
      },
    });
  } catch {}
}

// Android 13+ only shows the permission prompt after a channel exists, so create it first.
async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Timer',
    importance: Notifications.AndroidImportance.MAX,
  });
}

export async function hasPermission(): Promise<boolean> {
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Shows the system permission prompt (if needed). Returns true if allowed. */
export async function askPermission(): Promise<boolean> {
  try {
    await ensureChannel();
    const now = await Notifications.getPermissionsAsync();
    if (now.granted) return true;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Schedules one notification. Returns its id, or null if it failed. */
export async function scheduleAt(date: number, title: string, body: string): Promise<string | null> {
  try {
    await ensureChannel();
    return await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  } catch {
    return null;
  }
}

export async function cancel(id: string) {
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {}
}

export async function cancelAll() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {}
}

/** Runs `onTap` when the user taps one of our notifications. Returns an unsubscribe function. */
export function onNotificationTap(onTap: () => void): () => void {
  try {
    const sub = Notifications.addNotificationResponseReceivedListener(() => onTap());
    return () => sub.remove();
  } catch {
    return () => {};
  }
}
