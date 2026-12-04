// Phase 3b: alternate app icons (Pro). Spec: docs/specs/phase-3b.md section 4.
//
// How it works (library: expo-alternate-app-icons):
// - At build time its config plugin adds one Android "activity-alias" per icon (Classic is the
//   default alias). Art: scripts/art/gen_icons.py -> assets/icons/. Config: app.json plugins.
// - Switching = enabling one alias and disabling the others (PackageManager). Some launchers
//   close the app or take a few seconds to redraw when that happens, so we never switch while the
//   app is in front: the choice is saved right away and the real switch happens when the app goes
//   to the background (and again at the next app start, in case that was missed).
// - Expo Go has no such native module: appIconsAvailable() is false and nothing native is called.

import { requireOptionalNativeModule } from 'expo';
import type { ProSource } from './proSource';
import { Platform } from 'react-native';
import { isPro } from './pro';

export const APP_ICON_IDS = ['classic', 'night', 'sunday', 'doorman'] as const;
export type AppIconId = (typeof APP_ICON_IDS)[number];

export const isAppIconId = (v: unknown): v is AppIconId => typeof v === 'string' && (APP_ICON_IDS as readonly string[]).includes(v);

/** Names shown in Settings (draft; ux-microcopy-reviewer polishes). */
export const APP_ICON_INFO: Record<AppIconId, { name: string }> = {
  classic: { name: 'Classic' },
  night: { name: 'Night Shift' },
  sunday: { name: 'Sunday Best' },
  doorman: { name: 'The Doorman' },
};

/** The alias names in app.json (expo-alternate-app-icons plugin). null = the default alias (Classic). */
const NATIVE_NAME: Record<AppIconId, string | null> = {
  classic: null,
  night: 'NightShift',
  sunday: 'SundayBest',
  doorman: 'Doorman',
};

/** The few state fields these helpers need. */
interface IconFields {
  entitlements: { pro: boolean; source: ProSource | null };
  settings: { appIcon: AppIconId };
  active?: { kind: string } | null;
}

/** The icon the phone should show. Ex-Pro: the choice stays saved, but Classic comes back. */
export function shownAppIcon(s: IconFields): AppIconId {
  return isPro(s) ? s.settings.appIcon : 'classic';
}

/** Can the user pick this icon right now? Classic: always (except during focus). Others: Pro only. */
export function canSetAppIcon(s: IconFields, id: AppIconId): boolean {
  if (s.active?.kind === 'focus') return false; // no portraits while on duty
  return id === 'classic' || isPro(s);
}

// ---------------------------------------------------------------- native side (guarded)

interface AltIconsModule {
  supportsAlternateIcons?: boolean;
  getAppIconName(): string | null;
  setAlternateAppIcon(name: string | null): Promise<string | null>;
}

let cached: AltIconsModule | null | undefined;
function native(): AltIconsModule | null {
  if (cached === undefined) {
    try {
      cached = Platform.OS === 'android' ? requireOptionalNativeModule<AltIconsModule>('ExpoAlternateAppIcons') : null;
    } catch {
      cached = null;
    }
  }
  return cached;
}

/** True only in our own Android build (dev build or release). Expo Go: false. */
export function appIconsAvailable(): boolean {
  const m = native();
  return !!m && m.supportsAlternateIcons !== false;
}

/** The icon the launcher shows right now (null = unknown / not available). */
export function currentNativeIcon(): AppIconId | null {
  const m = native();
  if (!m) return null;
  try {
    const name = m.getAppIconName();
    return APP_ICON_IDS.find((id) => NATIVE_NAME[id] === name) ?? 'classic';
  } catch {
    return null;
  }
}

/**
 * Make the launcher show `want` (does nothing if it already does). Never throws.
 * Returns true if a switch was made.
 */
export async function applyAppIcon(want: AppIconId): Promise<boolean> {
  const m = native();
  if (!m || !appIconsAvailable()) return false;
  const now = currentNativeIcon();
  if (now === null || now === want) return false;
  try {
    await m.setAlternateAppIcon(NATIVE_NAME[want]);
    return true;
  } catch {
    return false;
  }
}
