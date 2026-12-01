// The timer "engine": runs the countdown / stopwatch, pauses, breaks,
// hands out rewards and trash, schedules "time's up" notifications,
// and catches you if you leave the app during a focus session (strict mode).

import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { Gift, rollGift, rollTrash } from '../data/catalog';
import { FAIL_LINES, SUCCESS_LINES, pickLine } from '../data/quotes';
import { COUNTUP_MIN_SUCCESS_MIN, MAX_COUNTED_MIN, PAUSES_PER_SESSION, keepGoingCaps, sessionCaps } from '../data/tuning';
import { playSfx } from '../sound/sfx';
import { activeName, activePronouns, fitLine } from './buddy';
import { ONGOING_ID, askPermission, cancel, cancelAll, hasPermission, hideOngoing, scheduleAt, showOngoing } from './notify';
import { ActiveTimer, State, reducer, useStore } from './store';

const GRACE_MS = 10_000; // how long you can leave the app before the hobo gets kicked off
const MAX_MS = MAX_COUNTED_MIN * 60_000;
const AUTO_BREAK_MS = 10_000; // auto-start break if the reward pop-up is left open this long

// Failure reasons. They use the active buddy's pronouns (Lady Marmalade is not a gentleman).
const pauseRanOut = (s: State) => {
  const p = activePronouns(s);
  return `${p.He} waited so long the bench was given to a more punctual ${p.gentleman}.`;
};
const CLOSED_APP = 'You closed the app, so a jogger claimed the bench for stretches.';
const leftApp = (s: State) => `You left the app, so the bench went to a more punctual ${activePronouns(s).gentleman}.`;

/** Focused time so far (pauses don't count). Never negative, even if the phone clock changes. */
export function elapsedMs(a: ActiveTimer, now: number) {
  return Math.max(0, a.baseMs + (a.pausedAt ?? now) - a.runFrom);
}

/** Time left on a countdown (frozen while paused). */
export function remainingMs(a: ActiveTimer, now: number) {
  return Math.max(0, a.endsAt - (a.pausedAt ?? now));
}

export interface Reward {
  success: boolean;
  item: Gift;
  caps: number;
  minutes: number;
  reason?: string;
  quote: string; // the hobo's line, picked once so it doesn't change on every re-render
  taskId?: string; // the task this session was for (lets the pop-up offer "Mark task done")
}

/** The reward pop-up's slice of the timer. Changes only when a session ends, not every tick. */
export interface RewardApi {
  reward: Reward | null;
  dismissReward: () => void;
  takeBreak: () => void; // close the reward and start a break
  nextBreakMin: number;
}

interface TimerApi {
  remainingMs: number; // countdown time left (or the chosen length when idle)
  elapsedMs: number; // stopwatch / keep going time
  pauseLeftMs: number | null; // while a focus is paused: time before it fails
  canPause: boolean;
  nextBreakMin: number;
  nextBreakLong: boolean;
  startFocus: () => void;
  startBreak: () => void;
  stop: () => void; // give up focus / skip break
  done: () => void; // "Done" in count-up, "Collect" when time is up
  keepGoing: () => void;
  pause: () => void;
  resume: () => void;
  reward: Reward | null;
  dismissReward: () => void;
  takeBreak: () => void; // close the reward and start a break
}

const Ctx = createContext<TimerApi | null>(null);
const RewardCtx = createContext<RewardApi | null>(null);

// Which "time's up" notification should exist right now (null = none).
function wantedNotif(s: State) {
  const a = s.active;
  if (!s.settings.notifications || !a || a.pausedAt !== null || a.timeUp || a.mode !== 'countdown') return null;
  const name = activeName(s);
  const p = activePronouns(s);
  const key = `${a.kind}-${a.startedAt}-${a.endsAt}`;
  if (a.kind === 'break') return { key, focus: false, date: a.endsAt, title: "Break's over.", body: 'The bench misses you.' };
  if (s.settings.strict)
    return { key, focus: true, date: a.endsAt, title: `${name} is waiting!`, body: `Time's up. ${p.He}'s guarding your loot on the bench. Come collect it.` };
  return { key, focus: true, date: a.endsAt, title: `${name} has awoken.`, body: `${p.He} found something for you.` };
}

/** A clock time in the phone's own format (14:35 or 2:35 PM). */
export function formatClock(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    const d = new Date(ms);
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
}

/**
 * Which always-visible timer note should exist right now (null = none). Spec: phase-3a.md section 4.
 * Focus only (no breaks). It shows the END time, not a live countdown (our JS sleeps in the background).
 * `key` changes whenever the text must change, so the note is only re-posted when needed.
 */
export function wantedOngoing(s: State, fmt: (ms: number) => string = formatClock): { key: string; title: string; body: string } | null {
  const a = s.active;
  if (!s.settings.notifications || !s.settings.ongoingNotif || !a || a.kind !== 'focus' || a.timeUp) return null;
  const name = activeName(s);
  const p = activePronouns(s);
  if (a.pausedAt !== null) {
    return { key: `paused-${a.startedAt}-${a.pauses}`, title: `${name} is on a tea break (paused)`, body: `${p.He} will wait. Briefly. With dignity.` };
  }
  if (a.mode === 'countup') {
    return {
      key: `up-${a.startedAt}-${a.keepGoing}`,
      title: `${name} is napping on the clock`,
      body: `Started ${fmt(a.startedAt)}.`,
    };
  }
  return {
    key: `down-${a.startedAt}-${a.endsAt}`,
    title: `${name} wakes up at ${fmt(a.endsAt)}`,
    body: `Do not disturb. ${p.He} is in an important meeting with the bench.`,
  };
}

/** The Bench "Working on" choice, checked against tasks/tags that still exist. A task brings its tag. */
function workingOn(s: State): { taskId?: string; tagId?: string } {
  const task = s.tasks.find((x) => x.id === s.focusOn.taskId && !x.done);
  const tagId = task ? task.tagId : s.focusOn.tagId;
  const tag = s.tags.find((x) => x.id === tagId);
  return { ...(task ? { taskId: task.id } : {}), ...(tag ? { tagId: tag.id } : {}) };
}

function breakInfo(s: State) {
  const n = Math.max(1, s.settings.sessionsBeforeLongBreak);
  const long = s.cycle > 0 && s.cycle % n === 0;
  return { long, minutes: long ? s.settings.longBreakMin : s.settings.breakMin };
}

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const { state, dispatch } = useStore();
  const [now, setNow] = useState(Date.now());
  const [reward, setReward] = useState<Reward | null>(null);
  const [permTick, setPermTick] = useState(0);
  const leftAt = useRef<number | null>(null);
  const checkedStartup = useRef(false);
  const finishedId = useRef<number | null>(null); // stops a session from being rewarded twice
  const lastTickSec = useRef<number | null>(null);
  const reminderId = useRef<string | null>(null); // strict-mode "come back!" note
  const reminderToken = useRef<object | null>(null); // which absence the pending reminder belongs to
  const notifRef = useRef<State['notif']>(null);
  const notifChain = useRef<Promise<void>>(Promise.resolve());
  const ongoingKey = useRef<string | null>('?'); // which always-visible note is showing (null = none, '?' = unknown: a killed app may have left one)
  const ongoingChain = useRef<Promise<void>>(Promise.resolve());

  // Always-fresh copy of the state, so callbacks never use old values.
  const stateRef = useRef(state);
  stateRef.current = state;
  const act = useCallback(
    (action: Parameters<typeof reducer>[1]) => {
      stateRef.current = reducer(stateRef.current, action);
      dispatch(action);
    },
    [dispatch],
  );

  const active = state.active;
  const maxPauseMs = state.settings.maxPauseMin * 60_000;

  const finishFocus = useCallback(
    (wantSuccess: boolean, reason?: string, at = Date.now()) => {
      const a = stateRef.current.active;
      if (!a || a.kind !== 'focus') return;
      if (finishedId.current === a.startedAt) return;
      finishedId.current = a.startedAt;

      const counted = Math.min(MAX_COUNTED_MIN, Math.floor(elapsedMs(a, at) / 60_000));
      let success = wantSuccess;
      let minutes: number;
      let caps: number;
      if (a.keepGoing) {
        // Overtime is never punished: always a success for planned + extra minutes.
        success = true;
        reason = undefined;
        const extra = Math.max(0, counted - a.minutes);
        minutes = Math.min(MAX_COUNTED_MIN, a.minutes + extra);
        caps = keepGoingCaps(a.minutes, extra);
      } else if (a.mode === 'countup') {
        if (success && counted < COUNTUP_MIN_SUCCESS_MIN) {
          success = false;
          reason = `Under ${COUNTUP_MIN_SUCCESS_MIN} minutes doesn't count. ${activePronouns(stateRef.current).He}'d barely sat down.`;
        }
        minutes = counted;
        caps = success ? sessionCaps(minutes) : 0;
      } else {
        minutes = success ? a.minutes : counted;
        caps = success ? sessionCaps(minutes) : 0;
      }

      const item = success ? rollGift(minutes) : rollTrash();
      act({ type: 'FINISH_FOCUS', success, itemId: item.id, caps, minutes, at });
      setReward({ success, item, caps, minutes, reason, quote: fitLine(pickLine(success ? SUCCESS_LINES : FAIL_LINES), stateRef.current), taskId: a.taskId });
      if (!success) playSfx('session_fail');
      else if (!a.timeUp) playSfx('session_complete'); // (time-up already played it)
      Haptics.notificationAsync(
        success ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
      ).catch(() => {});
    },
    [act],
  );

  const beginFocus = useCallback(() => {
    const s = stateRef.current;
    if (s.active) return;
    const t = Date.now();
    const link = workingOn(s);
    if (s.settings.timerMode === 'countup') {
      act({ type: 'START', timer: { kind: 'focus', mode: 'countup', startedAt: t, endsAt: t + MAX_MS, minutes: 0, ...link } });
    } else {
      const minutes = s.settings.focusMin;
      act({ type: 'START', timer: { kind: 'focus', startedAt: t, endsAt: t + minutes * 60_000, minutes, ...link } });
    }
    setNow(t);
    playSfx('session_start');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }, [act]);

  const startBreak = useCallback(() => {
    const s = stateRef.current;
    if (s.active) return;
    const t = Date.now();
    const { long, minutes } = breakInfo(s);
    act({ type: 'START', timer: { kind: 'break', startedAt: t, endsAt: t + minutes * 60_000, minutes, long } });
    setNow(t);
  }, [act]);

  const endBreak = useCallback(() => {
    act({ type: 'CANCEL_BREAK' });
    playSfx('break_end');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (stateRef.current.settings.autoStartFocus) {
      beginFocus();
      // The user may be on another tab or a stack screen (Settings, Quests...).
      // Bring them to the Bench, the only place they can see the timer and give up.
      router.navigate('/');
    }
  }, [act, beginFocus]);

  // Tick every half second while a timer runs (but not while waiting on "time's up")
  useEffect(() => {
    if (!active || active.timeUp) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [active]);

  // Keep the screen on while focusing
  useEffect(() => {
    if (active?.kind === 'focus') {
      activateKeepAwakeAsync('focus').catch(() => {});
      return () => {
        deactivateKeepAwake('focus').catch(() => {});
      };
    }
  }, [active?.kind]);

  // App was closed mid-session and reopened
  useEffect(() => {
    if (!state.loaded || checkedStartup.current) return;
    checkedStartup.current = true;
    notifRef.current = state.notif;
    const a = state.active;
    const t = Date.now();
    if (!a) {
      cancelAll(); // clean up any leftover notification from a killed session
      hideOngoing(); // and a leftover always-visible timer note
      return;
    }
    if (a.kind === 'break') {
      if (a.pausedAt === null && t >= a.endsAt) act({ type: 'CANCEL_BREAK' });
      else if (a.leftAt != null) act({ type: 'LEFT_APP', at: null });
      return;
    }
    if (a.pausedAt !== null) {
      if (a.leftAt != null) act({ type: 'LEFT_APP', at: null });
      // Leaving while paused is allowed, but the pause clock kept running
      if (t - a.pausedAt >= maxPauseMs) finishFocus(false, pauseRanOut(stateRef.current));
      return;
    }
    const left = a.leftAt ?? null;
    if (left !== null) act({ type: 'LEFT_APP', at: null }); // they're back now
    if (a.timeUp || !state.settings.strict) return;
    // Strict: same rules as coming back from the background, using the saved time they left.
    if (left === null) {
      // Old save without the "left at" time: we can't know, so the old rule applies.
      finishFocus(false, CLOSED_APP);
      return;
    }
    if (a.keepGoing) return finishFocus(true, undefined, left); // overtime: closed time doesn't count
    if (t - left <= GRACE_MS) return; // back in time
    if (a.mode === 'countdown' && left + GRACE_MS >= a.endsAt) return; // it ended first: "Collect" (time-up runs next)
    finishFocus(false, CLOSED_APP, left);
  }, [state.loaded, state.active, state.notif, state.settings.strict, maxPauseMs, finishFocus, act]);

  // Time-based events: time up, count-up limit, break over, pause ran out
  useEffect(() => {
    if (!checkedStartup.current || !active) return;
    if (active.pausedAt !== null) {
      if (active.kind === 'focus' && now - active.pausedAt >= maxPauseMs) finishFocus(false, pauseRanOut(stateRef.current));
      return;
    }
    if (active.kind === 'break') {
      if (now >= active.endsAt) endBreak();
      return;
    }
    if (active.timeUp || now < active.endsAt) return;
    if (active.mode === 'countdown') {
      act({ type: 'TIME_UP' }); // the Bench now offers "Collect" or "Keep going"
      playSfx('session_complete');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else {
      finishFocus(true); // count-up reached the max minutes
    }
  }, [now, active, maxPauseMs, finishFocus, endBreak, act]);

  // Tick sound once per second in the last 10 seconds of a countdown
  useEffect(() => {
    if (!active || active.pausedAt !== null || active.timeUp || active.mode !== 'countdown') return;
    const sec = Math.ceil((active.endsAt - now) / 1000);
    if (sec >= 1 && sec <= 10 && lastTickSec.current !== sec) {
      lastTickSec.current = sec;
      playSfx('tick_last_10s');
    }
  }, [now, active]);

  // Keep exactly one "time's up" notification in sync with the timer.
  // Pause, stop, fail and skip cancel it; resume reschedules it.
  useEffect(() => {
    if (!checkedStartup.current) return;
    notifChain.current = notifChain.current
      .then(async () => {
        const want = wantedNotif(stateRef.current);
        const have = notifRef.current;
        if (want?.key === have?.key) return;
        if (have) await cancel(have.id);
        notifRef.current = null;
        if (want && want.date > Date.now() && (await hasPermission())) {
          // Focus uses the sticky note's id, so the time's-up replaces it even if the app is asleep or closed
          const id = await scheduleAt(want.date, want.title, want.body, want.focus ? ONGOING_ID : undefined);
          if (id) notifRef.current = { id, key: want.key };
        }
        dispatch({ type: 'SET_NOTIF', notif: notifRef.current });
      })
      .catch(() => {});
  }, [state.loaded, state.active, state.settings.notifications, state.settings.strict, state.hoboName, state.activeBuddy, permTick, dispatch]);

  // Keep the always-visible timer note in sync: post on start, update on pause/resume,
  // remove on time's up, success, fail, give up and when turned off. Never touches strict mode.
  useEffect(() => {
    if (!checkedStartup.current) return;
    ongoingChain.current = ongoingChain.current
      .then(async () => {
        const want = wantedOngoing(stateRef.current);
        if ((want?.key ?? null) === ongoingKey.current) return;
        if (!want) {
          ongoingKey.current = null;
          await hideOngoing();
          return;
        }
        if (!(await hasPermission())) {
          if (ongoingKey.current !== null) await hideOngoing();
          ongoingKey.current = null;
          return;
        }
        // The state may have moved on while we waited: post only what is still wanted
        const still = wantedOngoing(stateRef.current);
        if (still?.key !== want.key) return;
        ongoingKey.current = (await showOngoing(want.title, want.body)) ? want.key : null;
      })
      .catch(() => {});
  }, [state.loaded, state.active, state.settings.notifications, state.settings.ongoingNotif, state.hoboName, state.activeBuddy, permTick]);

  // Strict mode: leaving the app counts as giving up (after a short grace period)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      const s = stateRef.current;
      const a = s.active;
      if (st === 'background' || st === 'inactive') {
        if (leftAt.current !== null) return;
        leftAt.current = Date.now();
        act({ type: 'LEFT_APP', at: leftAt.current }); // saved, in case Android kills the app
        // Strict mode: send a quick "they're waiting, come back!" reminder
        if (a?.kind === 'focus' && s.settings.strict && s.settings.notifications && a.pausedAt === null && !a.timeUp && reminderId.current === null) {
          const token = {};
          reminderToken.current = token;
          reminderId.current = 'pending';
          scheduleAt(Date.now() + 1000, `${activeName(s)} is waiting!`, 'Come back within 10 seconds, or a jogger claims the bench.').then((id) => {
            if (reminderToken.current === token) {
              reminderId.current = id;
              return;
            }
            // The user came back before scheduling finished: cancel it, keep no stale id
            if (id) cancel(id);
          });
        }
      } else if (st === 'active') {
        const left = leftAt.current;
        leftAt.current = null;
        if (reminderId.current && reminderId.current !== 'pending') cancel(reminderId.current);
        reminderId.current = null;
        reminderToken.current = null;
        if (left !== null) act({ type: 'LEFT_APP', at: null });
        const t = Date.now();
        setNow(t);
        if (!left || !a || a.kind !== 'focus' || !s.settings.strict || t - left <= GRACE_MS) return;
        if (a.pausedAt !== null) return; // paused: leaving is fine
        if (a.keepGoing) return finishFocus(true, undefined, left); // overtime: keep what you earned
        // Countdown: only fail if the timer was still running after the grace period
        if (a.mode === 'countdown' && left + GRACE_MS >= a.endsAt) return;
        finishFocus(false, leftApp(s), left);
      }
    });
    return () => sub.remove();
  }, [finishFocus, act]);

  // Auto-start break: if the success pop-up is left open, start the break after 10 s
  useEffect(() => {
    if (!reward?.success || !state.settings.autoStartBreaks) return;
    const id = setTimeout(() => {
      setReward(null);
      startBreak();
    }, AUTO_BREAK_MS);
    return () => clearTimeout(id);
  }, [reward, state.settings.autoStartBreaks, startBreak]);

  // First focus ever: explain notifications, then ask (before the timer starts,
  // so the system pop-up can't trip strict mode).
  const startFocus = useCallback(() => {
    const s = stateRef.current;
    if (s.active) return;
    if (!s.settings.notifications || s.notifAsked) return beginFocus();
    act({ type: 'NOTIF_ASKED' });
    Alert.alert(
      'A note from the bench',
      `When your timer ends, ${activeName(s)} would like to send you a little note. ${activePronouns(s).He} only writes when it matters. ${activePronouns(s).He}'s a busy ${activePronouns(s).man}.`,
      [
        { text: 'Not now', style: 'cancel', onPress: beginFocus },
        {
          text: 'Sure',
          onPress: () => {
            askPermission().finally(() => {
              setPermTick((n) => n + 1);
              beginFocus();
            });
          },
        },
      ],
      { cancelable: false },
    );
  }, [act, beginFocus]);

  const stop = useCallback(() => {
    const a = stateRef.current.active;
    if (a?.kind === 'focus') finishFocus(false);
    else if (a) act({ type: 'CANCEL_BREAK' });
  }, [finishFocus, act]);

  const done = useCallback(() => finishFocus(true), [finishFocus]);

  const keepGoing = useCallback(() => {
    act({ type: 'KEEP_GOING', at: Date.now(), maxMs: MAX_MS });
    setNow(Date.now());
  }, [act]);

  const pause = useCallback(() => {
    const a = stateRef.current.active;
    if (!a || (a.kind === 'focus' && a.pauses >= PAUSES_PER_SESSION)) return;
    act({ type: 'PAUSE', at: Date.now() });
  }, [act]);

  const resume = useCallback(() => {
    act({ type: 'RESUME', at: Date.now() });
    setNow(Date.now());
  }, [act]);

  const dismissReward = useCallback(() => {
    const wasSuccess = reward?.success;
    setReward(null);
    if (wasSuccess && stateRef.current.settings.autoStartBreaks) startBreak();
  }, [reward, startBreak]);

  const takeBreak = useCallback(() => {
    setReward(null);
    startBreak();
  }, [startBreak]);

  const next = breakInfo(state);
  const api: TimerApi = {
    remainingMs: active ? remainingMs(active, now) : state.settings.focusMin * 60_000,
    elapsedMs: active ? elapsedMs(active, now) : 0,
    pauseLeftMs: active?.kind === 'focus' && active.pausedAt !== null ? Math.max(0, maxPauseMs - (now - active.pausedAt)) : null,
    canPause: !!active && !active.timeUp && (active.kind === 'break' || active.pauses < PAUSES_PER_SESSION),
    nextBreakMin: next.minutes,
    nextBreakLong: next.long,
    startFocus,
    startBreak,
    stop,
    done,
    keepGoing,
    pause,
    resume,
    reward,
    dismissReward,
    takeBreak,
  };

  // Separate, memoized value for the reward pop-up: the root layout reads only this,
  // so it doesn't re-render on every 500 ms tick.
  const rewardApi = useMemo<RewardApi>(
    () => ({ reward, dismissReward, takeBreak, nextBreakMin: next.minutes }),
    [reward, dismissReward, takeBreak, next.minutes],
  );

  return (
    <RewardCtx.Provider value={rewardApi}>
      <Ctx.Provider value={api}>{children}</Ctx.Provider>
    </RewardCtx.Provider>
  );
}

/** Reward pop-up state only. Use this instead of useTimer() when you don't need the clock. */
export function useReward() {
  const ctx = useContext(RewardCtx);
  if (!ctx) throw new Error('useReward must be used inside TimerProvider');
  return ctx;
}

export function useTimer() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useTimer must be used inside TimerProvider');
  return ctx;
}

