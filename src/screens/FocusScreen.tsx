import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import GoalCard from '../components/GoalCard';
import HoboScene from '../components/HoboScene';
import WorkingOnPicker from '../components/WorkingOnPicker';
import { BREAK_LINES, FOCUS_LINES, pickLine } from '../data/quotes';
import { activeBuddy, activeName, activePronouns, idleLines } from '../state/buddy';
import { useHoboBehavior } from '../props/useHoboBehavior';
import { visibleProps } from '../state/pro';
import { shownBackground } from '../state/looks';
import { claimableCount } from '../state/progress';
import { playSfx } from '../sound/sfx';
import { useStore } from '../state/store';
import { hasFounderTitle, showBenchCard } from '../state/founder';
import { globalPopups } from '../state/popups';
import { useReward, useTimer } from '../state/timer';
import { Palette, shadow, useTheme, useThemedStyles } from '../theme';
import { UiIcon } from '../art/ui/Icons';
import { hatFor } from '../state/investor';

const PRESETS = [15, 25, 45, 60];

const fmt = (ms: number, roundUp = true) => {
  const total = roundUp ? Math.ceil(ms / 1000) : Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

// Plays the tap sound, then does the action
const tap = (fn: () => void) => () => {
  playSfx('button_tap');
  fn();
};

/** `isFocused`: is the Bench tab on screen (the route passes it; defaults to true). */
export default function FocusScreen({ isFocused = true }: { isFocused?: boolean } = {}) {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const t = useTimer();
  const active = state.active;
  const focusing = active?.kind === 'focus';
  const onBreak = active?.kind === 'break';
  const paused = active?.pausedAt != null;
  const countingUp = active ? active.mode === 'countup' : state.settings.timerMode === 'countup';
  const buddy = activeBuddy(state);
  const name = activeName(state);
  const p = activePronouns(state);
  const idle = useMemo(() => idleLines(buddy), [buddy]);
  const [speech, setSpeech] = useState(() => pickLine(idle));
  const toClaim = claimableCount(state.quests);
  const sleeping = focusing && !paused && !active?.timeUp;

  // Props in the park (only the ones the user can use: Pro props hide when Pro ends)
  const { placedProps, entitlements, founder } = state;
  const placed = useMemo(() => visibleProps({ placedProps, entitlements, founder }), [placedProps, entitlements, founder]);
  const placedDefs = useMemo(() => placed.map((x) => x.prop), [placed]);
  const { reward } = useReward();
  const modalOpen = globalPopups(state, !!reward).modalOpen; // pause prop moves under any global pop-up
  const hobo = useHoboBehavior({
    placed: placedDefs,
    buddyId: buddy.id,
    focusing,
    sleeping,
    onBreak,
    screenFocused: isFocused,
    modalOpen,
    onHoboFallback: () => setSpeech(pickLine(focusing ? FOCUS_LINES : idle)),
  });

  useEffect(() => {
    if (focusing) setSpeech(pickLine(FOCUS_LINES));
    else if (onBreak) setSpeech(pickLine(BREAK_LINES));
    else setSpeech(pickLine(idle));
  }, [focusing, onBreak, idle]);

  // Android back button can't sneak you out of the app while focusing.
  // But if a screen sits on top of the Bench (Settings, Quests...), back must still work:
  // that's the way home to the timer. Only block when there's nowhere to go back to.
  useEffect(() => {
    if (!focusing) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => !router.canGoBack());
    return () => sub.remove();
  }, [focusing]);

  const lastSession = state.sessions[0];
  const justFinished = !active && lastSession?.success && Date.now() - lastSession.startedAt < (lastSession.minutes + 5) * 60_000;
  const n = Math.max(1, state.settings.sessionsBeforeLongBreak);

  const setMinutes = (m: number) => dispatch({ type: 'SETTINGS', settings: { focusMin: Math.max(1, Math.min(120, m)) } });
  const setMode = (timerMode: 'countdown' | 'countup') => dispatch({ type: 'SETTINGS', settings: { timerMode } });

  const confirmGiveUp = () =>
    Alert.alert('Give up?', `${name} will be very disappointed. And you'll get trash.`, [
      { text: 'Stay focused', style: 'cancel' },
      { text: 'Give up', style: 'destructive', onPress: t.stop },
    ]);

  let status = 'is waiting for you to get to work.';
  if (active?.timeUp) status = 'woke up with something for you!';
  else if (paused && focusing) status = 'steps away to take an important call (from a pigeon).';
  else if (active?.keepGoing) status = 'is on overtime, billing it to the city.';
  else if (focusing) status = 'is napping on the job. You focus.';
  else if (onBreak && active?.long) status = "is taking a long lunch. Executives call it 'strategy'.";
  else if (onBreak) status = 'is on a break. So are you.';

  const clock = countingUp && !onBreak ? fmt(t.elapsedMs, false) : fmt(t.remainingMs);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <HoboScene
        founderPlaque={hasFounderTitle(state.founder)}
        sleeping={sleeping}
        equipped={state.equipped}
        look={buddy.look}
        buddyId={buddy.id}
        hat={hatFor(state, buddy.id)}
        speech={hobo.speech ?? speech}
        onPressHobo={hobo.onPressHobo}
        pose={hobo.pose}
        placedProps={placed}
        activeProp={hobo.activeProp}
        onPressProp={hobo.onPressProp}
        backgroundUri={shownBackground(state)}
      />

      <Text style={styles.name}>{name}</Text>
      <Text style={styles.status}>{status}</Text>

      <Text style={[styles.timer, onBreak && { color: C.green }, paused && { opacity: 0.5 }]}>{clock}</Text>
      {(!active || focusing) && (
        <Text style={styles.cycle}>
          Session {(state.cycle % n) + 1} of {n}
        </Text>
      )}
      {/* What this session is for (pick before starting; locked while focusing) */}
      {(!active || focusing) && <WorkingOnPicker />}
      {t.pauseLeftMs !== null && <Text style={styles.pauseLeft}>Paused. Resume within {fmt(t.pauseLeftMs)} or {name} loses the bench.</Text>}

      {!active && (
        <>
          <View style={styles.row}>
            {(['countdown', 'countup'] as const).map((m) => (
              <Pressable key={m} style={[styles.chip, styles.chipRow, state.settings.timerMode === m && styles.chipOn]} onPress={() => setMode(m)}>
                <UiIcon name={m === 'countdown' ? 'timer' : 'stopwatch'} size={20} onColor={state.settings.timerMode === m} />
                <Text style={[styles.chipText, state.settings.timerMode === m && { color: C.onAccent }]}>
                  {m === 'countdown' ? 'Timer' : 'Stopwatch'}
                </Text>
              </Pressable>
            ))}
          </View>

          {!countingUp && (
            <View style={styles.row}>
              <Pressable style={styles.small} onPress={() => setMinutes(state.settings.focusMin - 5)}>
                <Text style={styles.smallText}>−5</Text>
              </Pressable>
              {PRESETS.map((m) => (
                <Pressable key={m} style={[styles.chip, state.settings.focusMin === m && styles.chipOn]} onPress={() => setMinutes(m)}>
                  <Text style={[styles.chipText, state.settings.focusMin === m && { color: C.onAccent }]}>{m}</Text>
                </Pressable>
              ))}
              <Pressable style={styles.small} onPress={() => setMinutes(state.settings.focusMin + 5)}>
                <Text style={styles.smallText}>+5</Text>
              </Pressable>
            </View>
          )}

          <Pressable style={({ pressed }) => [styles.big, pressed && { backgroundColor: C.accentDark }]} onPress={tap(t.startFocus)}>
            <Text style={styles.bigText}>Start hustling</Text>
          </Pressable>

          {justFinished && (
            <Pressable style={styles.secondary} onPress={tap(t.startBreak)}>
              <Text style={styles.secondaryText}>Take a {t.nextBreakMin}-min break</Text>
            </Pressable>
          )}

          {/* Founding Members: today's ledger gift is waiting (gone once claimed, never during focus) */}
          {showBenchCard(state.founder, Date.now(), focusing) && (
            <Pressable style={styles.founderCard} onPress={tap(() => router.push('/founders'))} accessibilityRole="button" accessibilityLabel="Founders' Ledger: the Board has left you something">
              <UiIcon name="founder" size={26} />
              <Text style={styles.questText}>The Board has left you something</Text>
            </Pressable>
          )}

          {/* Quests and the monthly goal (hidden while focusing, so you can't wander off) */}
          <Pressable style={styles.questChip} onPress={tap(() => router.push('/quests'))} accessibilityLabel="The Business Plan">
            <UiIcon name="plan" size={22} />
            <Text style={styles.questText}>The Business Plan</Text>
            {toClaim > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{toClaim} to claim</Text>
              </View>
            )}
          </Pressable>
          <GoalCard compact />

          {state.settings.strict && (
            <Text style={styles.hint}>Strict mode: if you leave the app for more than 10 seconds, {name} loses the bench to a jogger.</Text>
          )}
        </>
      )}

      {/* Countdown finished: collect now, or keep going */}
      {active?.timeUp && (
        <>
          <Pressable style={styles.big} onPress={tap(t.done)}>
            <Text style={styles.bigText}>Collect reward</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={tap(t.keepGoing)}>
            <Text style={styles.secondaryText}>Keep going</Text>
          </Pressable>
        </>
      )}

      {active && !active.timeUp && (
        <View style={styles.row}>
          {focusing && countingUp && (
            <Pressable style={[styles.secondary, styles.primaryOutline]} onPress={tap(t.done)}>
              <Text style={[styles.secondaryText, { color: C.accent }]}>Done</Text>
            </Pressable>
          )}
          {paused ? (
            <Pressable style={styles.secondary} onPress={tap(t.resume)}>
              <Text style={styles.secondaryText}>Resume</Text>
            </Pressable>
          ) : (
            t.canPause && (
              <Pressable style={styles.secondary} onPress={tap(t.pause)}>
                <Text style={styles.secondaryText}>Pause</Text>
              </Pressable>
            )
          )}
          {focusing && !active.keepGoing && (
            <Pressable style={styles.secondary} onPress={tap(confirmGiveUp)}>
              <Text style={styles.secondaryText}>Give up</Text>
            </Pressable>
          )}
          {onBreak && (
            <Pressable style={styles.secondary} onPress={tap(t.stop)}>
              <Text style={styles.secondaryText}>Skip break</Text>
            </Pressable>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  container: { padding: 16, alignItems: 'center', paddingBottom: 40 },
  name: { marginTop: 14, fontSize: 22, fontWeight: '800', color: C.ink },
  status: { fontSize: 14, color: C.inkSoft, marginTop: 2, textAlign: 'center' },
  timer: { fontSize: 68, fontWeight: '800', color: C.ink, marginTop: 10, fontVariant: ['tabular-nums'] },
  cycle: { fontSize: 13, color: C.inkSoft, marginBottom: 10 },
  pauseLeft: { fontSize: 13, color: C.danger, marginBottom: 8, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16, flexWrap: 'wrap', justifyContent: 'center' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontWeight: '700', color: C.ink },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  small: { width: 40, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  smallText: { fontWeight: '700', color: C.inkSoft },
  big: { backgroundColor: C.accent, paddingVertical: 16, paddingHorizontal: 48, borderRadius: 30, ...shadow },
  bigText: { color: C.onAccent, fontSize: 18, fontWeight: '800' },
  secondary: { marginTop: 14, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 24, borderWidth: 2, borderColor: C.line },
  primaryOutline: { borderColor: C.accent },
  secondaryText: { color: C.inkSoft, fontWeight: '700', fontSize: 15 },
  questChip: { marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  founderCard: { marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, backgroundColor: C.card, borderWidth: 2, borderColor: C.cap, ...shadow },
  questText: { fontWeight: '800', color: C.ink },
  badge: { backgroundColor: C.accent, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { color: C.onAccent, fontWeight: '800', fontSize: 12 },
  hint: { marginTop: 16, fontSize: 12, color: C.inkSoft, textAlign: 'center', paddingHorizontal: 20 },
});
