// Local notifications ("time's up" messages). Local only: works in Expo Go on Android.
// Every function here fails silently, so a missing permission never breaks the timer.

import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';

const CHANNEL = 'timer';
const ONGOING_CHANNEL = 'ongoing';
/** Fixed id of the always-visible timer note: posting again replaces it. */
export const ONGOING_ID = 'hobodoro-ongoing';

// If the app is open, don't show a banner: the in-app reward pops up instead.
// The always-visible timer note is the exception: it always goes in the list (never as a banner),
// or it would never appear, since it's posted while the app is open. It is recognised by its
// data tag, not its id: the focus "time's up" note shares its id (so it replaces the sticky note).
export function setupNotifications() {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async (n) => {
        if (n?.request?.content?.data?.ongoing === true) {
          return { shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false };
        }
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

// The quiet channel for the always-visible timer: low importance = no sound, no pop-up banner.
async function ensureOngoingChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ONGOING_CHANNEL, {
    name: 'Timer in the notification bar',
    importance: Notifications.AndroidImportance.LOW,
    sound: null,
    enableVibrate: false,
    showBadge: false,
  });
}

/**
 * Shows (or replaces) the always-visible timer note right now. Sticky on Android
 * (can't be swiped away on Android 13 and older; Android 14+ allows it, that's fine).
 * Returns false if it failed.
 */
export async function showOngoing(title: string, body: string): Promise<boolean> {
  try {
    await ensureOngoingChannel();
    await Notifications.scheduleNotificationAsync({
      identifier: ONGOING_ID,
      content: { title, body, sticky: true, autoDismiss: false, sound: false, data: { ongoing: true } },
      trigger: { channelId: ONGOING_CHANNEL }, // no date = show now
    });
    return true;
  } catch {
    return false;
  }
}

/** Removes the always-visible timer note (if it's there). */
export async function hideOngoing() {
  try {
    await Notifications.dismissNotificationAsync(ONGOING_ID);
  } catch {}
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

/**
 * Schedules one notification. Returns its id, or null if it failed.
 * `identifier` (optional): a fixed id. A notification with the same id replaces the one shown,
 * so the focus "time's up" uses ONGOING_ID to replace the sticky "wakes up at" note when it fires.
 */
export async function scheduleAt(date: number, title: string, body: string, identifier?: string): Promise<string | null> {
  try {
    await ensureChannel();
    return await Notifications.scheduleNotificationAsync({
      ...(identifier ? { identifier } : {}),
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
