// The prop behavior engine (spec: docs/specs/interactive-props.md section 4).
// Pure functions only: no React, no timers, no sound. Easy to test.

import type { HoboPose, Interaction, PropAnim, PropDef, Trigger } from './types';

export interface EngineCtx {
  trigger: Trigger;
  placed: PropDef[]; // only visible props (Pro props hidden if not Pro)
  focusing: boolean;
  now: number;
  lastPlayed: Record<string, number>; // `${propId}:${interactionId}` -> time, in memory only (not saved)
  onlyPropId?: string; // tap_prop: just this prop
  ignoreCooldown?: boolean; // taps always respond (rule 4)
}

export type Candidate = { prop: PropDef; ix: Interaction };

/** What the scene should show for one interaction. */
export interface Played {
  propId: string;
  interaction: Interaction;
  pose: HoboPose;
  line?: string;
  sfx?: Interaction['sfx'];
  anim: PropAnim;
  durationMs: number;
}

const FOCUS_TRIGGERS: Trigger[] = ['focus_start', 'during_focus'];

/** Key used in `lastPlayed`. */
export const playKey = (propId: string, ixId: string) => `${propId}:${ixId}`;

/** Interactions that may play right now (rule 1). */
export function eligible(ctx: EngineCtx): Candidate[] {
  if (ctx.focusing && !FOCUS_TRIGGERS.includes(ctx.trigger)) return [];
  const out: Candidate[] = [];
  for (const prop of ctx.placed) {
    if (ctx.onlyPropId && prop.id !== ctx.onlyPropId) continue;
    for (const ix of prop.interactions) {
      if (ix.trigger !== ctx.trigger) continue;
      // Focus moves must be sleep moves (rule 7)
      if (ctx.trigger === 'during_focus' && ix.pose !== 'sleep') continue;
      const last = ctx.lastPlayed[playKey(prop.id, ix.id)];
      if (!ctx.ignoreCooldown && last !== undefined && ctx.now - last < ix.cooldownMs) continue;
      out.push({ prop, ix });
    }
  }
  return out;
}

/** Weighted random pick (rule 2). `rand` returns a number in [0, 1). */
export function pick(list: Candidate[], rand: () => number): Candidate | null {
  const items = list.filter((c) => c.ix.weight > 0);
  if (items.length === 0) return null;
  const total = items.reduce((sum, c) => sum + c.ix.weight, 0);
  let r = Math.min(Math.max(rand(), 0), 0.999999) * total;
  for (const c of items) {
    r -= c.ix.weight;
    if (r < 0) return c;
  }
  return items[items.length - 1];
}

/** The line to say: buddy lines win, else shared lines, random choice (rule 9). */
export function lineFor(ix: Interaction, buddyId: string, rand: () => number): string | undefined {
  const own = ix.buddyLines?.[buddyId];
  const lines = own && own.length > 0 ? own : ix.lines;
  if (!lines || lines.length === 0) return undefined;
  const i = Math.min(lines.length - 1, Math.floor(Math.max(0, rand()) * lines.length));
  return lines[i];
}

/**
 * One full engine step: eligible -> pick -> line. Returns what to show, or null (nothing eligible).
 * While focusing there is never a line, a sound or a prop animation (rule 1): only the pose changes.
 */
export function decide(ctx: EngineCtx, buddyId: string, rand: () => number): Played | null {
  const c = pick(eligible(ctx), rand);
  if (!c) return null;
  const quiet = ctx.focusing;
  return {
    propId: c.prop.id,
    interaction: c.ix,
    pose: c.ix.pose,
    line: quiet ? undefined : lineFor(c.ix, buddyId, rand),
    sfx: quiet ? undefined : c.ix.sfx,
    anim: quiet ? 'none' : (c.ix.propAnim ?? 'none'),
    durationMs: c.ix.durationMs,
  };
}

/** Returns a new lastPlayed map with this play recorded. */
export function markPlayed(lastPlayed: Record<string, number>, p: Played, now: number): Record<string, number> {
  return { ...lastPlayed, [playKey(p.propId, p.interaction.id)]: now };
}

/** Idle timer: random wait between 20 and 40 seconds (rule 6). */
export const IDLE_MIN_MS = 20_000;
export const IDLE_MAX_MS = 40_000;
export function nextIdleDelay(rand: () => number): number {
  const r = Math.min(Math.max(rand(), 0), 1);
  return Math.round(IDLE_MIN_MS + r * (IDLE_MAX_MS - IDLE_MIN_MS));
}

/** Can a during_focus move play now? At most one every `gapMs` (rule 7). */
export function focusMoveAllowed(lastFocusMoveAt: number | null, now: number, gapMs: number): boolean {
  return lastFocusMoveAt === null || now - lastFocusMoveAt >= gapMs;
}

/** Base pose when nothing plays (rule 8). */
export function basePose(sleeping: boolean): HoboPose {
  return sleeping ? 'sleep' : 'sit';
}

/** tap_hobo: 40% chance a prop interaction plays instead of the usual quote (rule 5). */
export const TAP_HOBO_CHANCE = 0.4;
