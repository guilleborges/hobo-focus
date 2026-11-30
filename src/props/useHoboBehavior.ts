// Wires the prop engine (engine.ts) to the timer, the Bench screen and taps.
// Spec: docs/specs/interactive-props.md section 4.
// Re-renders only when an interaction starts or ends. All timers are cleaned up.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import { FOCUS_PROP_GAP_MS } from '../data/props';
import { playSfx } from '../sound/sfx';
import { useReward } from '../state/timer';
import { EngineCtx, Played, TAP_HOBO_CHANCE, basePose, decide, focusMoveAllowed, markPlayed, nextIdleDelay } from './engine';
import type { HoboPose, PropAnim, PropDef, Trigger } from './types';

export interface HoboBehaviorInput {
  placed: PropDef[]; // visible props only (use visibleProps / canUseProp)
  buddyId: string;
  focusing: boolean; // a focus session exists (running, paused or time up)
  sleeping: boolean; // the hobo is asleep right now (focus running)
  onBreak: boolean;
  screenFocused: boolean; // the Bench is on screen (not another tab)
  modalOpen?: boolean; // a global pop-up (reward, achievement, letter) covers the screen: pause everything
  onHoboFallback: () => void; // tap on the hobo when no prop interaction plays (shows the usual quote)
}

export interface HoboBehavior {
  pose: HoboPose;
  speech?: string; // a prop line; undefined = show the screen's own speech
  activeProp?: { propId: string; anim: PropAnim };
  onPressProp: (propId: string) => void;
  onPressHobo: () => void;
}

interface Showing {
  pose: HoboPose;
  speech?: string;
  activeProp?: { propId: string; anim: PropAnim };
}

const WIGGLE_MS = 700;
const FOCUS_CHECK_MS = 30_000; // how often we look for a during_focus move (the 3-minute gap still applies)

export function useHoboBehavior(input: HoboBehaviorInput): HoboBehavior {
  const { focusing, sleeping, onBreak, screenFocused } = input;
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [showing, setShowing] = useState<Showing | null>(null);
  const { reward } = useReward();

  // Fresh copies for callbacks and timers, so they never use old values
  const inputRef = useRef(input);
  inputRef.current = input;
  const reduceRef = useRef(reduceMotion);
  reduceRef.current = reduceMotion;
  const playing = useRef(false);
  const endTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPlayed = useRef<Record<string, number>>({});
  const lastFocusMove = useRef<number | null>(null);
  const live = screenFocused && appActive && !input.modalOpen; // Bench visible, app in the foreground, no pop-up on top

  const stop = useCallback(() => {
    if (endTimer.current) clearTimeout(endTimer.current);
    endTimer.current = null;
    playing.current = false;
    setShowing(null);
  }, []);

  const show = useCallback(
    (p: Played) => {
      const now = Date.now();
      lastPlayed.current = markPlayed(lastPlayed.current, p, now);
      playing.current = true;
      if (p.sfx) playSfx(p.sfx); // engine already drops sounds while focusing
      setShowing({
        pose: p.pose,
        speech: p.line,
        activeProp: { propId: p.propId, anim: reduceRef.current ? 'none' : p.anim },
      });
      if (endTimer.current) clearTimeout(endTimer.current);
      endTimer.current = setTimeout(stop, p.durationMs);
    },
    [stop],
  );

  /** Runs the engine for a trigger. Returns true if something started. Never interrupts (rule 3). */
  const fire = useCallback(
    (trigger: Trigger, extra?: Partial<EngineCtx>): boolean => {
      if (playing.current) return false;
      const i = inputRef.current;
      if (i.placed.length === 0) return false;
      const ctx: EngineCtx = { trigger, placed: i.placed, focusing: i.focusing, now: Date.now(), lastPlayed: lastPlayed.current, ...extra };
      const p = decide(ctx, i.buddyId, Math.random);
      if (!p) return false;
      show(p);
      return true;
    },
    [show],
  );

  // App foreground / background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  // Phone "reduce motion" setting (rule 10)
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setReduceMotion(on))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  // Leaving the Bench or the app stops everything (rule 11). Also clean up on unmount.
  useEffect(() => {
    if (!live) stop();
  }, [live, stop]);
  useEffect(() => stop, [stop]);

  // A prop that was removed (or hidden) mid-interaction: stop showing it
  const placedKey = input.placed.map((p) => p.id).join('|');
  useEffect(() => {
    if (showing?.activeProp && !inputRef.current.placed.some((p) => p.id === showing.activeProp!.propId)) stop();
  }, [placedKey, showing, stop]);

  // Focus starts: stop any awake interaction, maybe a short silent move (focus_start)
  const wasFocusing = useRef(focusing);
  useEffect(() => {
    if (focusing && !wasFocusing.current) {
      stop();
      lastFocusMove.current = Date.now(); // the first during_focus move waits the full gap
      if (live) fire('focus_start');
    }
    if (!focusing && wasFocusing.current) stop(); // a sleep move must not outlive the session
    wasFocusing.current = focusing;
  }, [focusing, live, fire, stop]);

  // A break starts
  const wasOnBreak = useRef(onBreak);
  useEffect(() => {
    if (onBreak && !wasOnBreak.current && live) fire('break');
    wasOnBreak.current = onBreak;
  }, [onBreak, live, fire]);

  // Reward / fail pop-up closed
  const lastReward = useRef(reward);
  useEffect(() => {
    const prev = lastReward.current;
    lastReward.current = reward;
    if (prev && !reward && live && !inputRef.current.focusing) fire(prev.success ? 'reward' : 'fail');
  }, [reward, live, fire]);

  // Idle timer: every 20-40 s while awake on the Bench, also during breaks (rule 6)
  const idleOk = live && !focusing && !reward && !showing && input.placed.length > 0;
  // If a check finds nothing (e.g. everything on cooldown) we must schedule the next one,
  // otherwise idle moves stop for good. When something plays, `showing` turns idleOk off and back on.
  useEffect(() => {
    if (!idleOk) return;
    let id: ReturnType<typeof setTimeout>;
    const check = () => {
      if (!fire('idle')) id = setTimeout(check, nextIdleDelay(Math.random));
    };
    id = setTimeout(check, nextIdleDelay(Math.random));
    return () => clearTimeout(id);
  }, [idleOk, fire]);

  // Rare silent sleep moves while focusing (rule 7)
  const focusMovesOk = live && sleeping && input.placed.length > 0;
  useEffect(() => {
    if (!focusMovesOk) return;
    const id = setInterval(() => {
      const now = Date.now();
      if (playing.current || !focusMoveAllowed(lastFocusMove.current, now, FOCUS_PROP_GAP_MS)) return;
      if (fire('during_focus')) lastFocusMove.current = now;
    }, FOCUS_CHECK_MS);
    return () => clearInterval(id);
  }, [focusMovesOk, fire]);

  const onPressProp = useCallback(
    (propId: string) => {
      if (playing.current) return; // never interrupt a playing interaction
      const i = inputRef.current;
      // While focusing (or asleep): just a tiny silent wiggle (US4)
      if (i.focusing) {
        if (!i.placed.some((p) => p.id === propId) || reduceRef.current) return;
        playing.current = true;
        setShowing({ pose: basePose(i.sleeping), activeProp: { propId, anim: 'wiggle' } });
        endTimer.current = setTimeout(stop, WIGGLE_MS);
        return;
      }
      fire('tap_prop', { onlyPropId: propId, ignoreCooldown: true }); // taps always respond (rule 4)
    },
    [fire, stop],
  );

  const onPressHobo = useCallback(() => {
    const i = inputRef.current;
    if (!playing.current && !i.focusing && Math.random() < TAP_HOBO_CHANCE && fire('tap_hobo')) return;
    if (!playing.current) i.onHoboFallback(); // the usual quote / buddy line (rule 5)
  }, [fire]);

  const base = basePose(sleeping);
  return useMemo(
    () => ({
      pose: showing?.pose ?? base,
      speech: showing?.speech,
      activeProp: showing?.activeProp,
      onPressProp,
      onPressHobo,
    }),
    [showing, base, onPressProp, onPressHobo],
  );
}
