// App blocker rules (Phase 3b, section 5). Pure functions only: no native code here, so they are
// easy to test and safe to import anywhere (the store uses them in migrate()).

/** Saved in settings.blocker. */
export interface BlockerSettings {
  enabled: boolean;
  list: string[]; // package names the user chose
  disclosureAccepted: boolean; // tapped "I agree" on the disclosure screen
}

export const DEFAULT_BLOCKER: BlockerSettings = { enabled: false, list: [], disclosureAccepted: false };
export const MAX_BLOCKED = 200;

import { GALAXY_PACKAGE, PLAY_PACKAGE } from '../billing/packages';

/** Hobodoro's own packages (Google Play build and Galaxy Store build; src/billing/packages.js). */
export const OWN_PACKAGE = PLAY_PACKAGE;
export const OWN_GALAXY_PACKAGE = GALAXY_PACKAGE;

/**
 * Never listed or blockable on any phone: Hobodoro itself, Settings, phone/dialer and emergency apps.
 * The phone's own launcher, Settings and default dialer are added at runtime by the native module.
 */
export const NEVER_BLOCK: readonly string[] = [
  OWN_PACKAGE,
  OWN_GALAXY_PACKAGE,
  'host.exp.exponent', // Expo Go
  'com.android.settings',
  'com.android.phone',
  'com.android.dialer',
  'com.google.android.dialer',
  'com.samsung.android.dialer',
  'com.samsung.android.incallui',
  'com.android.server.telecom',
  'com.android.emergency',
  'com.google.android.apps.safetyhub',
  'com.sec.android.app.launcher',
  'com.google.android.apps.nexuslauncher',
  'com.android.launcher3',
];

export function isNeverBlocked(pkg: string, protectedPkgs: readonly string[] = []): boolean {
  return NEVER_BLOCK.includes(pkg) || protectedPkgs.includes(pkg);
}

const isPkg = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$/.test(v);

/**
 * Cleans a block list: valid package names only, no duplicates, never-blockable apps removed,
 * and (when `installed` is given) apps no longer on the phone dropped.
 */
export function cleanBlockList(list: unknown, protectedPkgs: readonly string[] = [], installed?: readonly string[]): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  for (const p of list) {
    if (!isPkg(p) || out.includes(p) || isNeverBlocked(p, protectedPkgs)) continue;
    if (installed && !installed.includes(p)) continue;
    out.push(p);
    if (out.length >= MAX_BLOCKED) break;
  }
  return out;
}

/** Saved blocker settings from any old save (or garbage) -> valid settings. */
export function cleanBlocker(v: unknown): BlockerSettings {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  return {
    enabled: o.enabled === true,
    list: cleanBlockList(o.list),
    disclosureAccepted: o.disclosureAccepted === true,
  };
}

/** The timer fields the blocker cares about. */
export interface BlockerTimer {
  kind: 'focus' | 'break';
  startedAt: number;
  endsAt: number;
  pausedAt: number | null;
  timeUp: boolean;
  mode: 'countdown' | 'countup';
}

/** Should apps be blocked in this session state? Focus (running or paused) yes; break, idle, time's up: no. */
export function sessionWantsBlocking(a: BlockerTimer | null | undefined): boolean {
  return !!a && a.kind === 'focus' && !a.timeUp;
}

/**
 * When the native service should stop by itself, even if the app's JS is asleep.
 * Countdown/count-up: the planned end. Paused: the end moves later after resuming, so allow the
 * longest pause on top. A little slack so it never stops a second too early.
 */
export function blockUntil(a: BlockerTimer, maxPauseMs: number, now: number): number {
  const SLACK = 5_000;
  if (a.pausedAt !== null) {
    const left = Math.max(0, a.endsAt - a.pausedAt);
    return Math.max(now, a.pausedAt + maxPauseMs) + left + SLACK;
  }
  return a.endsAt + SLACK;
}

export type BlockerPlan = { run: false } | { run: true; packages: string[]; endsAt: number; key: string };

/** What the blocking service should be doing right now. */
export function blockerPlan(
  input: {
    blocker: BlockerSettings;
    active: BlockerTimer | null | undefined;
    maxPauseMs: number;
    hasAccess: boolean;
    protectedPkgs?: readonly string[];
  },
  now: number,
): BlockerPlan {
  const { blocker, active, hasAccess } = input;
  if (!blocker.enabled || !blocker.disclosureAccepted || !hasAccess || !active || !sessionWantsBlocking(active)) return { run: false };
  const packages = cleanBlockList(blocker.list, input.protectedPkgs ?? []);
  if (packages.length === 0) return { run: false };
  const endsAt = blockUntil(active, input.maxPauseMs, now);
  // Changes only when the service needs new instructions (not every tick).
  const key = [active.startedAt, active.endsAt, active.pausedAt ?? '-', packages.join(',')].join('|');
  return { run: true, packages, endsAt, key };
}

/** The blocked screen's app name from the deep link (label first, then package, then a generic word). */
export function blockedAppName(label: string | string[] | undefined, pkg: string | string[] | undefined): string {
  const pick = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? '';
  return pick(label) || pick(pkg) || 'that app';
}
