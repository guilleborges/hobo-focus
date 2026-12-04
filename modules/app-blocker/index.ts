// JS face of the local native module "HoboAppBlocker" (Kotlin in ./android).
// Returns null where the native code isn't in the app (Expo Go, iOS, web, tests): callers must check.

import { requireOptionalNativeModule } from 'expo';

export interface LaunchableApp {
  packageName: string;
  label: string;
}

/** Texts the native side shows. `{app}` is replaced by the blocked app's name. */
export interface BlockerTexts {
  ongoingTitle: string;
  ongoingBody: string;
  alertTitle: string;
  alertBody: string;
  ongoingChannel: string;
  alertChannel: string;
}

export interface AppBlockerNative {
  hasUsageAccess(): boolean;
  openUsageAccessSettings(): boolean;
  /** "Display over other apps" (SYSTEM_ALERT_WINDOW) granted. Optional: older builds don't have it. */
  canDrawOverlays?(): boolean;
  /** Opens the phone's overlay permission page for Hobodoro. */
  openOverlaySettings?(): boolean;
  listLaunchableApps(): Promise<LaunchableApp[]>;
  protectedPackages(): string[];
  /** Starts or updates the blocking service. false = Android refused (try again when the app is in front). */
  startBlocking(packages: string[], endsAtMs: number, texts: Record<string, string>): boolean;
  stopBlocking(): boolean;
  isRunning(): boolean;
}

export function loadAppBlocker(): AppBlockerNative | null {
  return requireOptionalNativeModule<AppBlockerNative>('HoboAppBlocker');
}
