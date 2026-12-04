// Settings: timer options, notifications, hobo name, reset. Opens above the tabs (from the Log gear).

import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, ToastAndroid, View } from 'react-native';
import { PAUSE_MIN_RANGE } from '../data/tuning';
import { askPermission, hasPermission } from '../state/notify';
import { Settings, useStore } from '../state/store';
import { isDevBuild } from '../state/devFlag';
import { isPro } from '../state/pro';
import { activeName } from '../state/buddy';
import { deleteBackground, onDuty, pickBackground, shownBackground, shownPalette } from '../state/looks';
import { blockerAvailable, canDrawOverlays, hasUsageAccess, openOverlaySettings, openUsageAccessSettings } from '../blocker/native';
import { APP_ICON_IDS, APP_ICON_INFO, AppIconId, appIconsAvailable, canSetAppIcon, shownAppIcon } from '../state/appIcon';
import { PALETTE_IDS, PALETTE_INFO, PALETTES, Palette, PaletteId, shadow, useTheme, useThemedStyles } from '../theme';
import { ProBadge, UiIcon } from '../art/ui/Icons';
import { FounderArt } from '../art/items/ItemArt';
import { FOUNDER_TITLE } from '../data/founders';
import { feedbackEmail, feedbackMailto, hasFounderTitle, showLedger } from '../state/founder';
import ClubSheet, { runRestore } from '../components/ClubSheet';
import { hasInvestorTitle, ownsFounderPack } from '../state/investor';
import { INVESTOR_TITLE } from '../data/founderPack';

// Small helpers for the settings card
type NumKey = 'breakMin' | 'longBreakMin' | 'sessionsBeforeLongBreak' | 'maxPauseMin';
type BoolKey = 'strict' | 'autoStartBreaks' | 'autoStartFocus' | 'notifications' | 'ongoingNotif';

export default function SettingsScreen() {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const [name, setName] = useState(state.hoboName);
  const [notifAllowed, setNotifAllowed] = useState(true);
  const set = (settings: Partial<Settings>) => dispatch({ type: 'SETTINGS', settings });
  const focusing = state.active?.kind === 'focus';
  const pro = isPro(state);
  const photo = shownBackground(state);
  const [club, setClub] = useState(false); // Private Club sheet (soft paywall, never during focus)
  const [restoring, setRestoring] = useState(false);
  const [picking, setPicking] = useState(false);
  const palette = shownPalette(state);

  // Palettes: Park Bench is free; the rest are Pro (free users get the Private Club sheet).
  const pickPalette = (id: PaletteId) => {
    if (focusing) return;
    if (!pro && id !== 'park') return setClub(true);
    if (!pro) return; // free users already see the park colors: keep the saved Pro palette for later
    set({ palette: id });
  };

  // App icon (Pro). Saved now; the launcher switches when the app goes to the background (useAppIconSync).
  const appIcon = shownAppIcon(state);
  const pickIcon = (id: AppIconId) => {
    if (focusing || id === appIcon) return;
    if (!pro && id !== 'classic') return setClub(true);
    if (!canSetAppIcon(state, id)) return; // ex-Pro tapping Classic: already shown, keep the saved choice
    const apply = () => {
      set({ appIcon: id, appIconNoticeSeen: true });
      if (Platform.OS === 'android') ToastAndroid.show(`New portrait goes up when you leave the app.`, ToastAndroid.SHORT);
    };
    if (state.settings.appIconNoticeSeen) return apply();
    Alert.alert(
      'A new portrait',
      `${activeName(state)} is changing his portrait. It goes up when you leave the app. Your home screen shortcut may move or vanish for a moment (some phones also close Hobodoro); find Hobodoro in your app list.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Change it', onPress: apply },
      ],
    );
  };

  // "Your photo" (Pro): pick + crop, copy into the app folder, then drop the old copy.
  // The picker can stay open a long time (a focus session may auto-start meanwhile and the reducer
  // then refuses the new photo), so which file to delete is decided only after the reducer answered.
  const pendingBg = useRef<{ next: string; old: string | null } | null>(null);
  const [bgTick, setBgTick] = useState(0);
  useEffect(() => {
    const p = pendingBg.current;
    if (!p) return;
    pendingBg.current = null;
    if (state.settings.bgUri === p.next) {
      if (p.old && p.old !== p.next) deleteBackground(p.old); // accepted: drop the old copy
    } else {
      deleteBackground(p.next); // refused: keep the old photo, drop the new copy
    }
  }, [bgTick, state.settings.bgUri]);

  const pickPhoto = async () => {
    if (focusing || picking) return;
    if (!pro) return setClub(true);
    setPicking(true);
    try {
      const old = state.settings.bgUri;
      const res = await pickBackground();
      if (res.kind === 'picked') {
        pendingBg.current = { next: res.uri, old };
        set({ bgUri: res.uri });
        setBgTick((n) => n + 1);
      } else if (res.kind === 'error') {
        Alert.alert("Photo didn't make it", `${activeName(state)} couldn't carry that one over. Try another photo, or free up some phone storage.`);
      }
    } finally {
      setPicking(false);
    }
  };

  // "The park": back to the drawn park; the copied photo is deleted.
  const backToPark = () => {
    if (focusing || !photo) return;
    const old = state.settings.bgUri;
    set({ bgUri: null });
    deleteBackground(old);
  };

  // App blocker (Free, Phase 3b). Usage access is re-checked when the user comes back from phone Settings.
  const blocker = state.settings.blocker;
  const [usageAccess, setUsageAccess] = useState(() => hasUsageAccess());
  // Optional "Display over other apps": lets Android 10+ bring Hobodoro to the front (not just a notification).
  const [overlayOk, setOverlayOk] = useState(() => canDrawOverlays());
  useEffect(() => {
    if (!blockerAvailable()) return;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        setUsageAccess(hasUsageAccess());
        setOverlayOk(canDrawOverlays());
        hasPermission().then(setNotifAllowed); // may have been turned on/off in phone settings
      }
    });
    return () => sub.remove();
  }, []);
  const toggleBlocker = (on: boolean) => {
    if (focusing) return;
    if (on && !blocker.disclosureAccepted) return router.push('/blocker-setup'); // disclosure first, always
    dispatch({ type: 'SETTINGS', settings: { blocker: { ...blocker, enabled: on } } });
    if (on) hasPermission().then(setNotifAllowed); // the "blocked app" alert needs notifications
    if (on && !hasUsageAccess()) openUsageAccessSettings();
  };
  // Ask for notifications; if Android won't show the prompt any more, open the phone settings.
  const fixBlockerNotifs = async () => {
    const ok = await askPermission();
    setNotifAllowed(ok);
    if (!ok) Linking.openSettings().catch(() => {});
  };
  const chooseApps = () => router.push(blocker.disclosureAccepted ? '/blocker-apps' : '/blocker-setup');

  // Show a hint if notifications are blocked in the phone settings
  useEffect(() => {
    hasPermission().then(setNotifAllowed);
  }, [state.notifAsked]);

  const Chips = ({ label, k, options, unit = ' min' }: { label: string; k: NumKey; options: number[]; unit?: string }) => (
    <>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {options.map((m) => (
          <Pressable key={m} style={[styles.chip, state.settings[k] === m && styles.chipOn]} onPress={() => set({ [k]: m })}>
            <Text style={[styles.chipText, state.settings[k] === m && { color: C.onAccent }]}>
              {m}
              {unit}
            </Text>
          </Pressable>
        ))}
      </View>
    </>
  );

  const Toggle = ({ label, k, hint, disabled = false }: { label: string; k: BoolKey; hint: string; disabled?: boolean }) => (
    <View style={[styles.switchRow, disabled && styles.off]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.muted}>{hint}</Text>
      </View>
      <Switch
        value={state.settings[k]}
        disabled={disabled}
        onValueChange={(v) => set({ [k]: v })}
        trackColor={{ true: C.accent, false: C.line }}
        accessibilityLabel={label}
      />
    </View>
  );

  const pauseOptions = [1, 3, 5, 10].filter((m) => m >= PAUSE_MIN_RANGE.min && m <= PAUSE_MIN_RANGE.max);
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headRow}>
        <Pressable hitSlop={12} onPress={() => router.back()} accessibilityLabel="Back">
          <Text style={styles.back}>‹ Back</Text>
        </Pressable>
      </View>
      <Text style={styles.title}>Settings</Text>

      {/* Private Club (Pro): always here, never pushy. Restore purchases lives here too. */}
      <View style={[styles.card, { marginBottom: 16 }]}>
        <Pressable
          style={[styles.row, focusing && styles.off]}
          disabled={focusing}
          onPress={() => setClub(true)}
          accessibilityRole="button"
          testID="settings-club"
        >
          <View style={{ flex: 1 }}>
            <View style={styles.proRow}>
              <ProBadge size={18} />
              <Text style={styles.cardTitle}>{activeName(state)}'s Private Club</Text>
            </View>
            <Text style={styles.muted}>{pro ? "You're a member. Thank you, splendid person." : 'Pro looks, props and comforts. The park stays free.'}</Text>
          </View>
          <Text style={styles.chev}>›</Text>
        </Pressable>
        <Pressable
          style={[styles.row, restoring && styles.off]}
          disabled={restoring}
          onPress={async () => {
            setRestoring(true);
            const m = await runRestore(dispatch, activeName(state));
            setRestoring(false);
            Alert.alert('Restore purchases', m);
          }}
          accessibilityRole="button"
          testID="settings-restore"
        >
          <Text style={[styles.label, { flex: 1 }]}>{restoring ? 'Checking the books…' : 'Restore purchases'}</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Sir Reginald's name (only he can be renamed)</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          onEndEditing={() => dispatch({ type: 'RENAME', name: name.trim() || 'Sir Reginald' })}
          maxLength={24}
        />
        {hasInvestorTitle(state) && (
          <View style={styles.founderTitle} testID="settings-investor-title">
            <Text style={styles.founderTitleText}>Title: {INVESTOR_TITLE}</Text>
          </View>
        )}
        {ownsFounderPack(state) && (
          <>
            <Text style={styles.label}>Sir Reginald's wardrobe</Text>
            <View style={styles.chips}>
              {([
                ['classic', 'Classic beanie'],
                ['investor_tophat', 'Founding Investor top hat'],
              ] as const).map(([id, label]) => {
                const on = state.settings.hat === id;
                return (
                  <Pressable
                    key={id}
                    testID={`hat-${id}`}
                    style={[styles.chip, on && styles.chipOn]}
                    onPress={() => set({ hat: id })}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.chipText, on && { color: C.onAccent }]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
        {hasFounderTitle(state.founder) && (
          <View style={styles.founderTitle}>
            <FounderArt name="badge" size={22} label={null} />
            <Text style={styles.founderTitleText}>{FOUNDER_TITLE}</Text>
          </View>
        )}

        <Text style={styles.label}>Timer mode</Text>
        <View style={styles.chips}>
          {(['countdown', 'countup'] as const).map((m) => (
            <Pressable key={m} style={[styles.chip, styles.chipRow, state.settings.timerMode === m && styles.chipOn]} onPress={() => set({ timerMode: m })}>
              <UiIcon name={m === 'countdown' ? 'timer' : 'stopwatch'} size={18} onColor={state.settings.timerMode === m} />
              <Text style={[styles.chipText, state.settings.timerMode === m && { color: C.onAccent }]}>{m === 'countdown' ? 'Timer' : 'Stopwatch'}</Text>
            </Pressable>
          ))}
        </View>

        <Chips label="Break length" k="breakMin" options={[3, 5, 10, 15]} />
        <Chips label="Long break length" k="longBreakMin" options={[10, 15, 20, 30]} />
        <Chips label="Long break after" k="sessionsBeforeLongBreak" options={[2, 3, 4, 5, 6]} unit=" sessions" />
        <Chips label="Longest pause" k="maxPauseMin" options={pauseOptions} />

        <Toggle label="Strict mode" k="strict" hint="Leaving the app during focus counts as giving up." />
        <Toggle label="Auto-start breaks" k="autoStartBreaks" hint="The break starts by itself after a finished session." />
        <Toggle label="Auto-start focus" k="autoStartFocus" hint="The next session starts by itself when a break ends." />
        <Toggle label="Notifications" k="notifications" hint="A note from the bench when your timer ends." />
        <Toggle
          label="Show the timer in notifications"
          k="ongoingNotif"
          hint={`A quiet note in your notification bar showing when ${activeName(state)} wakes up.`}
          disabled={!state.settings.notifications}
        />
        {state.settings.notifications && state.notifAsked && !notifAllowed && (
          <Text style={styles.warn}>Notifications are blocked. Turn them on for Expo Go / Hobodoro in your phone settings.</Text>
        )}

        {/* Testing only (Expo Go / dev builds): never in release builds. */}
        {isDevBuild() && (
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Pro (testing)</Text>
              <Text style={styles.muted}>Unlocks all Pro props for testing. No payment.</Text>
            </View>
            <Switch
              value={isPro(state)}
              onValueChange={(on) => dispatch({ type: 'SET_PRO', on })}
              trackColor={{ true: C.accent, false: C.line }}
              accessibilityLabel="Pro (testing)"
            />
          </View>
        )}
      </View>

      {/* Looks (Phase 3a). Locked while focusing. */}
      <View style={[styles.card, { marginTop: 16 }]}>
        <View style={styles.cardHead}>
          <UiIcon name="palette" size={26} />
          <Text style={[styles.cardTitle, { marginBottom: 0 }]}>Looks</Text>
        </View>
        {focusing && <Text style={styles.muted}>{onDuty(activeName(state))}</Text>}

        <Pressable
          style={[styles.row, focusing && styles.off]}
          disabled={focusing}
          onPress={() => router.push('/wallpaper')}
          accessibilityRole="button"
          accessibilityLabel="Make a wallpaper"
        >
          <UiIcon name="portrait" size={30} style={{ marginRight: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Make a wallpaper</Text>
            <Text style={styles.muted}>Commission a portrait for your lock screen.</Text>
          </View>
          <Text style={styles.chev}>›</Text>
        </Pressable>

        <Text style={styles.label}>Background</Text>
        <Text style={styles.muted}>{`${activeName(state)} is willing to relocate. Temporarily. For the view.`}</Text>
        <View style={[styles.chips, { marginTop: 8 }, focusing && styles.off]}>
          <Pressable
            style={[styles.chip, !photo && styles.chipOn]}
            disabled={focusing}
            onPress={backToPark}
            accessibilityRole="button"
            accessibilityState={{ selected: !photo }}
            accessibilityLabel="The park"
          >
            <Text style={[styles.chipText, !photo && { color: C.onAccent }]}>The park</Text>
          </Pressable>
          <Pressable
            style={[styles.chip, styles.chipRow, !!photo && styles.chipOn]}
            disabled={focusing || picking}
            onPress={pickPhoto}
            accessibilityRole="button"
            accessibilityState={{ selected: !!photo }}
            accessibilityLabel="Your photo"
          >
            {photo && <Image source={{ uri: photo }} style={styles.thumb} />}
            <Text style={[styles.chipText, !!photo && { color: C.onAccent }]}>{photo ? 'Change photo' : 'Your photo'}</Text>
            {!pro && (
              <View style={[styles.pro, styles.proRow]}>
                <ProBadge size={13} onColor style={styles.badgeFlat} />
                <Text style={styles.proText}>Pro</Text>
              </View>
            )}
          </Pressable>
        </View>

        <Text style={styles.label}>Palette</Text>
        <Text style={styles.muted}>Repaint the app. The park refuses to change colors.</Text>
        <View style={[styles.swatches, focusing && styles.off]}>
          {PALETTE_IDS.map((id) => {
            const p = PALETTES[id];
            const on = palette === id;
            const locked = !pro && id !== 'park';
            return (
              <Pressable
                key={id}
                style={styles.swatchTile}
                disabled={focusing}
                onPress={() => pickPalette(id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: focusing }}
                accessibilityLabel={`${PALETTE_INFO[id].name} palette${locked ? ', Pro' : ''}`}
              >
                {/* A tiny room in that palette: the page, a card with a line of text, and a button */}
                <View style={[styles.swatch, { backgroundColor: p.bg, borderColor: on ? C.ink : C.line }, on && styles.swatchOn]}>
                  <View style={[styles.swatchCard, { backgroundColor: p.card, borderColor: p.line }]}>
                    <View style={[styles.swatchInk, { backgroundColor: p.ink }]} />
                    <View style={[styles.swatchInk, { backgroundColor: p.inkSoft, width: '55%' }]} />
                  </View>
                  <View style={styles.swatchDots}>
                    <View style={[styles.swatchBtn, { backgroundColor: p.accent }]} />
                    <View style={[styles.swatchDot, { backgroundColor: p.green }]} />
                    <View style={[styles.swatchDot, { backgroundColor: p.cap }]} />
                  </View>
                  {locked && (
                    <View style={styles.swatchPro}>
                      <ProBadge size={14} style={styles.badgeFlat} />
                    </View>
                  )}
                </View>
                <Text style={[styles.swatchName, on && styles.swatchNameOn]} numberOfLines={2}>
                  {PALETTE_INFO[id].name}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {!pro && <Text style={styles.muted}>Palettes with the gold monocle are Pro. Park Bench is always free.</Text>}

        {/* App icon (Pro, Phase 3b). Needs our own build: Expo Go hides it. */}
        {appIconsAvailable() && (
          <>
            <Text style={styles.label}>App icon</Text>
            <Text style={styles.muted}>Choose the portrait on your home screen.</Text>
            <View style={[styles.swatches, focusing && styles.off]}>
              {APP_ICON_IDS.map((id) => {
                const on = appIcon === id;
                const locked = !pro && id !== 'classic';
                return (
                  <Pressable
                    key={id}
                    style={styles.iconTile}
                    disabled={focusing}
                    onPress={() => pickIcon(id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on, disabled: focusing }}
                    accessibilityLabel={`${APP_ICON_INFO[id].name} app icon${locked ? ', Pro' : ''}`}
                  >
                    <View style={[styles.iconFrame, { borderColor: on ? C.ink : 'transparent' }]}>
                      <Image source={ICON_THUMBS[id]} style={styles.iconImg} />
                      {locked && (
                        <View style={styles.swatchPro}>
                          <ProBadge size={14} style={styles.badgeFlat} />
                        </View>
                      )}
                    </View>
                    <Text style={[styles.swatchName, on && styles.swatchNameOn]} numberOfLines={2}>
                      {APP_ICON_INFO[id].name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {!pro && <Text style={styles.muted}>Icons with the gold monocle are Pro. Classic is always free.</Text>}
          </>
        )}
      </View>

      {/* App blocker (Free, Phase 3b). Needs our own build: Expo Go shows a short note instead. */}
      <View style={[styles.card, { marginTop: 16 }]}>
        <View style={styles.cardHead}>
          <UiIcon name="shield" size={26} />
          <Text style={[styles.cardTitle, { marginBottom: 0 }]}>App blocker</Text>
        </View>
        {!blockerAvailable() ? (
          <Text style={styles.muted}>Available in your Hobodoro app (not in Expo Go).</Text>
        ) : (
          <>
            {focusing && <Text style={styles.muted}>{`${activeName(state)} is on duty. Blocker settings are locked until the session ends.`}</Text>}
            <View style={[styles.switchRow, focusing && styles.off]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Block apps while focusing</Text>
                <Text style={styles.muted}>Opening a blocked app during focus sends you back to the bench.</Text>
              </View>
              <Switch
                value={blocker.enabled && blocker.disclosureAccepted}
                disabled={focusing}
                onValueChange={toggleBlocker}
                trackColor={{ true: C.accent, false: C.line }}
                accessibilityLabel="Block apps while focusing"
              />
            </View>
            <Pressable style={styles.row} onPress={chooseApps} accessibilityRole="button" accessibilityLabel="Choose apps to block">
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Choose apps</Text>
                <Text style={styles.muted}>{blocker.list.length === 0 ? 'None chosen yet, so nothing gets blocked.' : `${blocker.list.length} chosen.`}</Text>
              </View>
              <Text style={styles.chev}>›</Text>
            </Pressable>
            {blocker.enabled && blocker.disclosureAccepted && !usageAccess && (
              <Pressable disabled={focusing} onPress={() => openUsageAccessSettings()} accessibilityRole="button" accessibilityLabel="Turn on Usage access">
                <Text style={styles.warn}>Usage access is off, so nothing gets blocked. Tap to turn it on for Hobodoro.</Text>
              </Pressable>
            )}
            {blocker.enabled && blocker.disclosureAccepted && (
              <View style={[styles.row, focusing && !overlayOk && styles.off]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{`Let ${activeName(state)} pop up over other apps`}</Text>
                  <Text style={styles.muted}>Recommended. Then blocked apps get closed for you, not just a notification.</Text>
                </View>
                {overlayOk ? (
                  <UiIcon name="check" size={24} label="Pop-up allowed" style={{ marginHorizontal: 8 }} />
                ) : (
                  <Pressable
                    disabled={focusing}
                    onPress={() => openOverlaySettings()}
                    accessibilityRole="button"
                    accessibilityLabel="Allow display over other apps"
                    style={styles.miniBtn}
                  >
                    <Text style={styles.miniBtnText}>Allow</Text>
                  </Pressable>
                )}
              </View>
            )}
            {blocker.enabled && blocker.disclosureAccepted && !notifAllowed && (
              <Pressable onPress={fixBlockerNotifs} accessibilityRole="button" accessibilityLabel="Turn on notifications">
                <Text style={styles.warn}>{`Without notifications, ${activeName(state)} can't tap you on the shoulder. Tap to turn them on for Hobodoro.`}</Text>
              </Pressable>
            )}
          </>
        )}
      </View>

      {/* Founding Members (closed testers, forever). Feedback is never rewarded (Play policy). */}
      {showLedger(state.founder) && (
        <View style={[styles.card, { marginTop: 16 }]}>
          <View style={styles.cardHead}>
            <UiIcon name="founder" size={26} />
            <Text style={[styles.cardTitle, { marginBottom: 0 }]}>Founding Members</Text>
          </View>
          <Pressable style={styles.row} onPress={() => router.push('/founders')} accessibilityRole="button" accessibilityLabel="Founders' Ledger">
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Founders' Ledger</Text>
              <Text style={styles.muted}>Daily gifts from the Board, and the welcome letter.</Text>
            </View>
            <Text style={styles.chev}>›</Text>
          </Pressable>
          <Pressable
            style={styles.row}
            onPress={() => Linking.openURL(feedbackMailto()).catch(() => Alert.alert('No email app', `No email app found. Write to ${feedbackEmail()} from any device; the Board reads everything.`))}
            accessibilityRole="button"
            accessibilityLabel="Send feedback"
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Send feedback</Text>
              <Text style={styles.muted}>Tell the Board what's broken or boring.</Text>
            </View>
            <Text style={styles.chev}>›</Text>
          </Pressable>
        </View>
      )}

      {/* Sir Reginald's Private Club: real memberships (src/billing/), never during focus */}
      <ClubSheet
        visible={club && !focusing}
        onClose={() => setClub(false)}
      />

      <Pressable
        style={styles.reset}
        onPress={() =>
          Alert.alert(
            'Reset all progress?',
            // RESET restores the starting state (initialState), so the text lists everything that goes,
            // including placed props and the Pro testing switch.
            `This resets your bottle caps, stash, decor, placed props, buddies, tasks and history, plus quests, Honorary Titles, letters and settings${isDevBuild() ? ', and turns Pro (testing) off' : ''}. It can't be undone.`,
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Reset everything',
                style: 'destructive',
                onPress: () => {
                  deleteBackground(state.settings.bgUri); // the copied background photo goes too
                  dispatch({ type: 'RESET' });
                },
              },
            ],
          )
        }
      >
        <Text style={{ color: C.danger, fontWeight: '700' }}>Reset all progress</Text>
      </Pressable>
    </ScrollView>
  );
}

// Small previews of the app icons (made by scripts/art/gen_icons.py)
const ICON_THUMBS: Record<AppIconId, number> = {
  classic: require('../../assets/icons/classic-thumb.png'),
  night: require('../../assets/icons/night-thumb.png'),
  sunday: require('../../assets/icons/sunday-thumb.png'),
  doorman: require('../../assets/icons/doorman-thumb.png'),
};

const makeStyles = (C: Palette) => StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', color: C.ink, marginBottom: 12 },
  headRow: { flexDirection: 'row', marginBottom: 4 },
  back: { fontSize: 16, fontWeight: '800', color: C.accentDark },
  muted: { color: C.inkSoft, fontSize: 12 },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 14, ...shadow },
  label: { fontWeight: '700', color: C.ink, marginBottom: 6, marginTop: 6 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 10, color: C.ink, backgroundColor: C.field, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  warn: { color: C.danger, fontSize: 12, marginTop: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontWeight: '700', color: C.ink, fontSize: 13 },
  switchRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  reset: { marginTop: 24, alignItems: 'center', padding: 12 },
  off: { opacity: 0.45 },
  cardTitle: { fontSize: 18, fontWeight: '800', color: C.ink, marginBottom: 2 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, minHeight: 48 },
  founderTitle: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  founderTitleText: { fontWeight: '800', color: C.cap, fontSize: 13 },
  chev: { fontSize: 26, color: C.inkSoft, paddingHorizontal: 6 },
  miniBtn: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, backgroundColor: C.accent, marginLeft: 8 },
  miniBtnText: { color: C.onAccent, fontWeight: '800' },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  thumb: { width: 28, height: 21, borderRadius: 4 },
  pro: { backgroundColor: C.cap, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  proRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badgeFlat: { transform: [] },
  proText: { color: C.onAccent, fontWeight: '800', fontSize: 11 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8, marginBottom: 6 },
  swatchTile: { width: '30.5%', alignItems: 'center' },
  swatch: { width: '100%', height: 60, borderRadius: 12, borderWidth: 2, padding: 6, justifyContent: 'space-between', overflow: 'hidden' },
  swatchOn: { borderWidth: 3, padding: 5 },
  swatchCard: { borderRadius: 6, borderWidth: 1, paddingHorizontal: 5, paddingVertical: 4, gap: 3 },
  swatchInk: { height: 3, borderRadius: 2, width: '85%' },
  swatchDots: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatchBtn: { width: 22, height: 9, borderRadius: 5 },
  swatchDot: { width: 9, height: 9, borderRadius: 5 },
  swatchPro: { position: 'absolute', right: 3, bottom: 3, backgroundColor: C.card, borderColor: C.cap, borderWidth: 1.5, borderRadius: 10, width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  swatchName: { marginTop: 4, fontSize: 12, fontWeight: '700', color: C.inkSoft, textAlign: 'center' },
  swatchNameOn: { color: C.ink, fontWeight: '800' },
  iconTile: { width: '22%', alignItems: 'center' },
  iconFrame: { borderRadius: 40, borderWidth: 3, padding: 2 },
  iconImg: { width: 56, height: 56, borderRadius: 28 },
});
