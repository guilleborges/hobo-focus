// What the home screen widget shows, as plain data (spec: docs/specs/phase-3b.md section 3).
// Pure functions only: no React, no native code, so tests and the widget's background task can use them.
// The widget shows END times, never a ticking countdown (widgets can't redraw every second).

import { formatClock } from '../state/clock';
import { activeBuddy, activeName } from '../state/buddy';
import type { HoboPose } from '../props/types';
import type { State } from '../state/store';
import { hatFor } from '../state/investor';
import { appScheme } from '../billing/store';

/** Widget name used by the config plugin in app.json and by every update call. Never rename it. */
export const WIDGET_NAME = 'HoboBench';

/** Deep links with this build's scheme ("hobodoro", or "hobodoro-galaxy" in Galaxy builds). The Bench is "/". */
export const OPEN_BENCH_URI = `${appScheme()}://`;
export const START_FOCUS_URI = `${appScheme()}://?start=focus`;

export type WidgetStateId = 'idle' | 'focus' | 'countup' | 'paused' | 'break' | 'timeUp';

export interface WidgetModel {
  state: WidgetStateId;
  pose: HoboPose;
  title: string;
  button: { label: string; uri: string } | null;
  buddyId: string;
  hat?: string; // Founder Pack top hat on Sir Reginald (only when worn)
}

type WidgetFields = Pick<State, 'active' | 'activeBuddy' | 'hoboName'> & Partial<Pick<State, 'settings' | 'paidItems'>>;

export function widgetModel(s: WidgetFields, now: number, fmt: (ms: number) => string = formatClock): WidgetModel {
  const buddyId = activeBuddy(s).id;
  const name = activeName(s);
  const a = s.active;
  const hat = hatFor(s, buddyId);
  const base = { buddyId, button: null, ...(hat ? { hat } : {}) };

  if (!a) return idle();
  if (a.pausedAt !== null) return { ...base, state: 'paused', pose: 'sit', title: 'On a tea break (paused)' };

  if (a.kind === 'break') {
    // The break ended while the app slept: next app open clears it, the widget can say so already.
    if (now >= a.endsAt) return idle();
    return { ...base, state: 'break', pose: 'sit', title: `Break until ${fmt(a.endsAt)}` };
  }

  // Focus. A countdown past its end time is "time up" even if the app hasn't noticed yet.
  if (a.timeUp || (a.mode === 'countdown' && now >= a.endsAt)) {
    return { ...base, state: 'timeUp', pose: 'sit', title: 'Loot is waiting on the bench.', button: { label: 'Collect', uri: OPEN_BENCH_URI } };
  }
  if (a.mode === 'countup') {
    return { ...base, state: 'countup', pose: 'sleep', title: `Napping on the clock since ${fmt(a.startedAt)}` };
  }
  return { ...base, state: 'focus', pose: 'sleep', title: `${name} wakes at ${fmt(a.endsAt)}` };

  function idle(): WidgetModel {
    return { ...base, state: 'idle', pose: 'sit', title: `${name} is free for a meeting.`, button: { label: 'Start focus', uri: START_FOCUS_URI } };
  }
}

/** A short key: the widget only needs redrawing when this changes. */
export function widgetKey(m: WidgetModel): string {
  return [m.state, m.pose, m.title, m.button?.label ?? '', m.buddyId, m.hat ?? ''].join('|');
}
