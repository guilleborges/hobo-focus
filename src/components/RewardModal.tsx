// Pop-up shown when a focus session ends (gift or trash).

import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { RARITY_COLORS } from '../data/catalog';
import { FAIL_LINES, SUCCESS_LINES, pickLine } from '../data/quotes';
import { useStore } from '../state/store';
import { useTimer } from '../state/timer';
import { C } from '../theme';

export default function RewardModal() {
  const { reward, dismissReward, startBreak } = useTimer();
  const { state } = useStore();
  if (!reward) return null;
  const { item, success, caps, minutes, reason } = reward;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={dismissReward}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.header}>{success ? `${minutes} minutes done!` : 'Session failed'}</Text>
          {!!reason && <Text style={styles.reason}>{reason}</Text>}
          <Text style={styles.quote}>
            {state.hoboName}: "{pickLine(success ? SUCCESS_LINES : FAIL_LINES)}"
          </Text>
          <Text style={styles.emoji}>{item.emoji}</Text>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={[styles.rarity, { color: RARITY_COLORS[item.rarity] }]}>{item.rarity.toUpperCase()}</Text>
          <Text style={styles.blurb}>{item.blurb}</Text>
          {caps > 0 && <Text style={styles.caps}>+{caps} 🧢 bottle caps</Text>}

          {success ? (
            <View style={{ width: '100%', gap: 10, marginTop: 18 }}>
              <Pressable
                style={styles.btn}
                onPress={() => {
                  dismissReward();
                  startBreak();
                }}
              >
                <Text style={styles.btnText}>Take a {state.settings.breakMin}-min break</Text>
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

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30,22,15,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', backgroundColor: C.card, borderRadius: 24, padding: 22, alignItems: 'center' },
  header: { fontSize: 22, fontWeight: '800', color: C.ink },
  reason: { color: '#B0413E', textAlign: 'center', marginTop: 6 },
  quote: { color: C.inkSoft, fontStyle: 'italic', textAlign: 'center', marginTop: 8 },
  emoji: { fontSize: 80, marginTop: 12 },
  name: { fontSize: 20, fontWeight: '800', color: C.ink },
  rarity: { fontWeight: '800', letterSpacing: 1, fontSize: 12, marginTop: 2 },
  blurb: { color: C.inkSoft, textAlign: 'center', marginTop: 4 },
  caps: { marginTop: 10, fontWeight: '800', color: C.cap, fontSize: 16 },
  btn: { backgroundColor: C.accent, padding: 14, borderRadius: 16, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  btnGhost: { padding: 12, alignItems: 'center' },
  btnGhostText: { color: C.inkSoft, fontWeight: '700' },
});
