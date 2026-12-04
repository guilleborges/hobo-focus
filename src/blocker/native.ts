// The ONE door to the app blocker's native code (local module modules/app-blocker).
// Expo Go, iOS, web and tests don't have it: blockerAvailable() is false and every call quietly
// does nothing (returns false / empty). Nothing here ever throws.

import { Platform } from 'react-native';

import { AppBlockerNative, BlockerTexts, LaunchableApp, loadAppBlocker } from '../../modules/app-blocker';
import { appScheme } from '../billing/store';

export type { LaunchableApp, BlockerTexts } from '../../modules/app-blocker';

let mod: AppBlockerNative | null | undefined; // undefined = not checked yet

function native(): AppBlockerNative | null {
  if (mod === undefined) {
    try {
      mod = Platform.OS === 'android' ? loadAppBlocker() : null;
    } catch {
      mod = null;
    }
  }
  return mod;
}

/** Is the blocker's native code in this app? (Our dev/release build: yes. Expo Go: no.) */
export function blockerAvailable(): boolean {
  return native() !== null;
}

export function hasUsageAccess(): boolean {
  try {
    return native()?.hasUsageAccess() === true;
  } catch {
    return false;
  }
}

export function openUsageAccessSettings(): boolean {
  try {
    return native()?.openUsageAccessSettings() === true;
  } catch {
    return false;
  }
}

/** "Display over other apps" granted? Then Android 10+ lets the blocker bring Hobodoro to the front. */
export function canDrawOverlays(): boolean {
  try {
    const m = native();
    return typeof m?.canDrawOverlays === 'function' && m.canDrawOverlays() === true;
  } catch {
    return false;
  }
}

/** Opens the phone's "Display over other apps" page for Hobodoro. */
export function openOverlaySettings(): boolean {
  try {
    const m = native();
    return typeof m?.openOverlaySettings === 'function' && m.openOverlaySettings() === true;
  } catch {
    return false;
  }
}

export async function listLaunchableApps(): Promise<LaunchableApp[]> {
  try {
    const apps = (await native()?.listLaunchableApps()) ?? [];
    return apps.filter((a) => a && typeof a.packageName === 'string').map((a) => ({ packageName: a.packageName, label: a.label || a.packageName }));
  } catch {
    return [];
  }
}

export function protectedPackages(): string[] {
  try {
    return native()?.protectedPackages() ?? [];
  } catch {
    return [];
  }
}

export function startBlocking(packages: string[], endsAtMs: number, texts: BlockerTexts): boolean {
  try {
    // `scheme`: where the "blocked" screen link points (Galaxy builds use their own scheme)
    return native()?.startBlocking(packages, endsAtMs, { ...texts, scheme: appScheme() }) === true;
  } catch {
    return false;
  }
}

export function stopBlocking(): void {
  try {
    native()?.stopBlocking();
  } catch {
    // nothing to stop
  }
}

export function isBlockingRunning(): boolean {
  try {
    return native()?.isRunning() === true;
  } catch {
    return false;
  }
}

/** Tests only: forget the cached module so a test can swap the mock. */
export function _resetBlockerForTests(): void {
  mod = undefined;
}
