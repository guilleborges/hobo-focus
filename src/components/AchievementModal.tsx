// Pop-up for newly earned achievements ("Honorary Titles").
// One title: shows it big. Several at once (e.g. right after an update): one summary.
// The caps are paid when the player taps Collect.

import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ACHIEVEMENTS, Achievement } from '../data/achievements';
import { useStore } from '../state/store';
import { Palette, useTheme, useThemedStyles } from '../theme';
import { CapIcon } from '../art/ui/Icons';
import { AchievementArt } from '../art/items/ItemArt';

export default function AchievementModal() {
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const list = [...new Set(state.achievementInbox)]
    .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
    .filter((a): a is Achievement => !!a);
  if (list.length === 0) return null;
  const total = list.reduce((sum, a) => sum + a.reward, 0);
  const collect = () => dispatch({ type: 'COLLECT_ACHIEVEMENTS' });
  const one = list.length === 1 ? list[0] : null;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={collect}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.kicker}>New Honorary Title{one ? '' : 's'}!</Text>
          {one ? (
            <>
              <View style={styles.art}>
                <AchievementArt id={one.id} unlocked size={120} label={null} />
              </View>
              <Text style={styles.title}>{one.title}</Text>
              <Text style={styles.desc}>{one.description}</Text>
            </>
          ) : (
            <View style={styles.list}>
              {list.map((a) => (
                <View key={a.id} style={styles.rowWrap}>
                  <AchievementArt id={a.id} unlocked size={36} label={null} />
                  <Text style={styles.row}>{a.title}</Text>
                </View>
              ))}
            </View>
          )}
          <Text style={styles.caps}>+{total} <CapIcon size={17} /> bottle caps</Text>
          <Pressable style={styles.btn} onPress={collect}>
            <Text style={styles.btnText}>Collect</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30,22,15,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', backgroundColor: C.card, borderRadius: 24, padding: 22, alignItems: 'center' },
  kicker: { fontSize: 13, fontWeight: '800', color: C.accentDark, letterSpacing: 1, textTransform: 'uppercase' },
  art: { marginTop: 8, marginBottom: 2 },
  title: { fontSize: 22, fontWeight: '800', color: C.ink, textAlign: 'center' },
  desc: { color: C.inkSoft, textAlign: 'center', marginTop: 4 },
  list: { marginTop: 12, alignSelf: 'stretch', gap: 6 },
  rowWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  row: { flex: 1, fontSize: 16, fontWeight: '700', color: C.ink },
  caps: { marginTop: 14, fontWeight: '800', color: C.cap, fontSize: 16 },
  btn: { marginTop: 18, width: '100%', backgroundColor: C.accent, padding: 14, borderRadius: 16, alignItems: 'center' },
  btnText: { color: C.onAccent, fontWeight: '800', fontSize: 16 },
});
