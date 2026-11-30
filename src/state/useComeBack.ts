// Background helpers for quests, achievements and letters (used once, in the root layout):
// - "TICK" on app open, when the app comes back to the front, and every minute.
//   That draws new quests on a new day/week, writes the weekly letter, and checks achievements.
// - Plays sounds (and a small toast) when a quest is completed, an achievement unlocks or a letter arrives.

import { useEffect, useRef } from 'react';
import { AppState, Platform, ToastAndroid } from 'react-native';
import { findQuest } from '../data/quests';
import { playSfx } from '../sound/sfx';
import { completedQuestIds } from './progress';
import { useStore } from './store';

const TICK_MS = 60_000;

export function useComeBack() {
  const { state, dispatch } = useStore();

  // TICK: on load, on return to the app, and once a minute
  useEffect(() => {
    if (!state.loaded) return;
    const tick = () => dispatch({ type: 'TICK', at: Date.now() });
    tick();
    const id = setInterval(tick, TICK_MS);
    const sub = AppState.addEventListener('change', (st) => st === 'active' && tick());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [state.loaded, dispatch]);

  // Quest completed: sound + toast (not for quests that were already complete at startup)
  const done = completedQuestIds(state.quests);
  const doneKey = done.join(',');
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!state.loaded) return;
    const ids = doneKey ? doneKey.split(',') : [];
    if (seen.current === null) {
      seen.current = new Set(ids);
      return;
    }
    const fresh = ids.filter((id) => !seen.current!.has(id));
    seen.current = new Set(ids);
    if (fresh.length === 0) return;
    playSfx('quest_complete');
    const q = findQuest(fresh[0]);
    if (q && Platform.OS === 'android') ToastAndroid.show(`Business plan complete: ${q.title}. Claim it in The Business Plan!`, ToastAndroid.SHORT);
  }, [state.loaded, doneKey]);

  // Achievement unlocked
  const inbox = state.achievementInbox.length;
  const lastInbox = useRef(0);
  useEffect(() => {
    if (inbox > lastInbox.current) playSfx('achievement_unlocked');
    lastInbox.current = inbox;
  }, [inbox]);

  // Letter arrived
  useEffect(() => {
    if (state.letterPopup) playSfx('letter_arrived');
  }, [state.letterPopup]);
}
