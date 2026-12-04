// Pop-up shown when a focus session ends (gift or trash).

import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { playSfx } from '../sound/sfx';
import { RARITY_COLORS } from '../data/catalog';
import { activeName } from '../state/buddy';
import { useStore } from '../state/store';
import { useReward } from '../state/timer';
import { Palette, useTheme, useThemedStyles } from '../theme';
import { CapIcon, UiIcon } from '../art/ui/Icons';
import { GiftArt } from '../art/items/ItemArt';

export default function RewardModal() {
  const styles = useThemedStyles(makeStyles);
  const C = useTheme();
  const { reward, dismissReward, takeBreak, nextBreakMin } = useReward();
  const { state, dispatch } = useStore();
  if (!reward) return null;
  const { item, success, caps, minutes, reason, quote } = reward;
  // The task this session was for (if it still exists)
  const task = reward.taskId ? state.tasks.find((t) => t.id === reward.taskId) : undefined;
  const markDone = () => {
    if (!task || task.done) return;
    playSfx('task_done');
    dispatch({ type: 'TOGGLE_TASK', id: task.id, at: Date.now() });
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={dismissReward}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.header}>{success ? `${minutes} minutes done!` : reason ? 'Session ended early' : 'You gave up early'}</Text>
          {!!reason && <Text style={styles.reason}>{reason}</Text>}
          <Text style={styles.quote}>
            {activeName(state)}: "{quote}"
          </Text>
          <View style={styles.art}>
            <GiftArt id={item.id} size={112} label={null} />
          </View>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={[styles.rarity, { color: RARITY_COLORS[item.rarity] }]}>{item.rarity.toUpperCase()}</Text>
          <Text style={styles.blurb}>{item.blurb}</Text>
          {caps > 0 && <Text style={styles.caps}>+{caps} <CapIcon size={17} /> bottle caps</Text>}

          {success ? (
            <View style={{ width: '100%', gap: 10, marginTop: 18 }}>
              {task && (
                <Pressable style={[styles.btnTask, task.done && { opacity: 0.6 }]} onPress={markDone} disabled={task.done}>
                  <Text style={styles.btnTaskText} numberOfLines={1}>
                    {task.done ? (
                      <>
                        <UiIcon name="check" size={16} inline color={C.green} /> "{task.title}" done
                      </>
                    ) : (
                      `Mark "${task.title}" done`
                    )}
                  </Text>
                </Pressable>
              )}
              <Pressable
                style={styles.btn}
                onPress={takeBreak}
              >
                <Text style={styles.btnText}>Take a {nextBreakMin}-min break</Text>
              </Pressable>
              <Pressable style={styles.btnGhost} onPress={dismissReward}>
                <Text style={styles.btnGhostText}>Nice, thanks</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable style={[styles.btn, { marginTop: 18, width: '100%' }]} onPress={dismissReward}>
              <Text style={styles.btnText}>Ugh. Fine.</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30,22,15,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', backgroundColor: C.card, borderRadius: 24, padding: 22, alignItems: 'center' },
  header: { fontSize: 22, fontWeight: '800', color: C.ink },
  reason: { color: C.danger, textAlign: 'center', marginTop: 6 },
  quote: { color: C.inkSoft, fontStyle: 'italic', textAlign: 'center', marginTop: 8 },
  art: { marginTop: 10, marginBottom: 2 },
  name: { fontSize: 20, fontWeight: '800', color: C.ink },
  rarity: { fontWeight: '800', letterSpacing: 1, fontSize: 12, marginTop: 2 },
  blurb: { color: C.inkSoft, textAlign: 'center', marginTop: 4 },
  caps: { marginTop: 10, fontWeight: '800', color: C.cap, fontSize: 16 },
  btn: { backgroundColor: C.accent, padding: 14, borderRadius: 16, alignItems: 'center' },
  btnText: { color: C.onAccent, fontWeight: '800', fontSize: 16 },
  btnTask: { padding: 12, borderRadius: 16, alignItems: 'center', borderWidth: 2, borderColor: C.green },
  btnTaskText: { color: C.green, fontWeight: '800', fontSize: 15 },
  btnGhost: { padding: 12, alignItems: 'center' },
  btnGhostText: { color: C.inkSoft, fontWeight: '700' },
});
