// The timer "engine": runs the countdown, hands out rewards and trash,
// and catches you if you leave the app during a focus session (strict mode).

import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Gift, rollGift, rollTrash } from '../data/catalog';
import { useStore } from './store';

const GRACE_MS = 10_000; // how long you can leave the app before the hobo gets kicked off

export interface Reward {
  success: boolean;
  item: Gift;
  caps: number;
  minutes: number;
  reason?: string;
}

interface TimerApi {
  remainingMs: number;
  startFocus: () => void;
  startBreak: () => void;
  stop: () => void; // give up focus / skip break
  reward: Reward | null;
  dismissReward: () => void;
}

const Ctx = createContext<TimerApi | null>(null);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const { state, dispatch } = useStore();
  const [now, setNow] = useState(Date.now());
  const [reward, setReward] = useState<Reward | null>(null);
  const leftAt = useRef<number | null>(null);
  const checkedStartup = useRef(false);
  const finishedId = useRef<number | null>(null); // stops a session from being rewarded twice
  const active = state.active;

  const finishFocus = useCallback(
    (success: boolean, reason?: string) => {
      if (!state.active || state.active.kind !== 'focus') return;
      if (finishedId.current === state.active.startedAt) return;
      finishedId.current = state.active.startedAt;
      const minutes = state.active.minutes;
      const item = success ? rollGift(minutes) : rollTrash();
      const caps = success ? Math.max(1, Math.round(minutes / 5)) : 0;
      dispatch({ type: 'FINISH_FOCUS', success, itemId: item.id, caps });
      setReward({ success, item, caps, minutes, reason });
      Haptics.notificationAsync(
        success ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
      ).catch(() => {});
    },
    [state.active, dispatch],
  );

  // Tick every half second while a timer runs
  useEffect(() => {
    if (!active) return;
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
    const a = state.active;
    if (!a) return;
    if (a.kind === 'break') {
      if (Date.now() >= a.endsAt) dispatch({ type: 'CANCEL_BREAK' });
      return;
    }
    if (state.settings.strict) finishFocus(false, 'You closed the app, so he got kicked off the bench.');
  }, [state.loaded, state.active, state.settings.strict, finishFocus, dispatch]);

  // Timer reached zero
  useEffect(() => {
    if (!checkedStartup.current || !active || now < active.endsAt) return;
    if (active.kind === 'focus') finishFocus(true);
    else {
      dispatch({ type: 'CANCEL_BREAK' });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
  }, [now, active, finishFocus, dispatch]);

  // Strict mode: leaving the app counts as giving up (after a short grace period)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' || s === 'inactive') {
        if (leftAt.current === null) leftAt.current = Date.now();
      } else if (s === 'active') {
        const left = leftAt.current;
        leftAt.current = null;
        setNow(Date.now());
        if (left && state.active?.kind === 'focus' && state.settings.strict && Date.now() - left > GRACE_MS && Date.now() < state.active.endsAt) {
          finishFocus(false, 'You left the app, so a park ranger kicked him off the bench.');
        }
      }
    });
    return () => sub.remove();
  }, [state.active, state.settings.strict, finishFocus]);

  const startFocus = useCallback(() => {
    const t = Date.now();
    const minutes = state.settings.focusMin;
    dispatch({ type: 'START', timer: { kind: 'focus', startedAt: t, endsAt: t + minutes * 60_000, minutes } });
    setNow(t);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }, [state.settings.focusMin, dispatch]);

  const startBreak = useCallback(() => {
    const t = Date.now();
    const minutes = state.settings.breakMin;
    dispatch({ type: 'START', timer: { kind: 'break', startedAt: t, endsAt: t + minutes * 60_000, minutes } });
    setNow(t);
  }, [state.settings.breakMin, dispatch]);

  const stop = useCallback(() => {
    if (state.active?.kind === 'focus') finishFocus(false);
    else dispatch({ type: 'CANCEL_BREAK' });
  }, [state.active, finishFocus, dispatch]);

  const remainingMs = active ? Math.max(0, active.endsAt - now) : state.settings.focusMin * 60_000;

  return (
    <Ctx.Provider value={{ remainingMs, startFocus, startBreak, stop, reward, dismissReward: () => setReward(null) }}>
      {children}
    </Ctx.Provider>
  );
}

export function useTimer() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useTimer must be used inside TimerProvider');
  return ctx;
}
