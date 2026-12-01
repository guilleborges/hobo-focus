// Bench chip: "Working on: <task or tag>". Tap to choose (only before starting).

import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../state/store';
import { dayKey, dueLabel, sectionOf } from '../tasks/logic';
import { Palette, useTheme, useThemedStyles } from '../theme';
import { Chip } from './TaskEditor';

/** What to show for the current choice (also used while focusing). */
export function useWorkingOnLabel(): { label: string; color: string | null } {
  const { state } = useStore();
  const a = state.active;
  const taskId = a?.kind === 'focus' ? a.taskId : state.focusOn.taskId;
  const task = state.tasks.find((t) => t.id === taskId);
  const tagId = a?.kind === 'focus' ? a.tagId : task ? task.tagId : state.focusOn.tagId;
  const tag = state.tags.find((t) => t.id === tagId);
  if (task) return { label: task.title, color: tag?.color ?? null };
  if (tag) return { label: tag.name, color: tag.color };
  return { label: 'Anything', color: null };
}

export default function WorkingOnPicker() {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const [open, setOpen] = useState(false);
  const locked = state.active?.kind === 'focus';
  const { label, color } = useWorkingOnLabel();
  const today = dayKey(Date.now());

  // Open tasks, most urgent first (overdue, today, upcoming, no date)
  const tasks = useMemo(() => {
    const rank = { overdue: 0, today: 1, upcoming: 2, nodate: 3, done: 4 };
    return state.tasks
      .filter((t) => !t.done)
      .sort((a, b) => rank[sectionOf(a, today)] - rank[sectionOf(b, today)] || (a.due ?? '').localeCompare(b.due ?? ''));
  }, [state.tasks, today]);

  const choose = (taskId: string | null, tagId: string | null) => {
    dispatch({ type: 'SET_FOCUS_ON', taskId, tagId });
    setOpen(false);
  };

  return (
    <>
      <Pressable
        style={[styles.chip, locked && { opacity: 0.7 }]}
        onPress={() => !locked && setOpen(true)}
        disabled={locked}
        accessibilityLabel={`Working on ${label}`}
      >
        {color && <View style={[styles.dot, { backgroundColor: color }]} />}
        <Text style={styles.chipText} numberOfLines={1}>
          Working on: <Text style={{ fontWeight: '800' }}>{label}</Text>
        </Text>
        {!locked && <Text style={styles.caret}>▾</Text>}
      </Pressable>

      <Modal transparent animationType="slide" visible={open} onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} accessibilityLabel="Close" />
          <View style={styles.sheet}>
            <Text style={styles.h}>What are we working on?</Text>
            <View style={styles.chips}>
              <Chip label="Anything" on={!state.focusOn.taskId && !state.focusOn.tagId} onPress={() => choose(null, null)} />
              {state.tags.map((t) => (
                <Chip key={t.id} label={t.name} color={t.color} on={!state.focusOn.taskId && state.focusOn.tagId === t.id} onPress={() => choose(null, t.id)} />
              ))}
            </View>

            <Text style={styles.label}>Tasks</Text>
            <FlatList
              data={tasks}
              keyExtractor={(t) => t.id}
              style={{ maxHeight: 320 }}
              ListEmptyComponent={<Text style={styles.muted}>No open tasks. Add some in the Tasks tab.</Text>}
              renderItem={({ item: t }) => {
                const tag = state.tags.find((x) => x.id === t.tagId);
                const on = state.focusOn.taskId === t.id;
                return (
                  <Pressable style={[styles.row, on && styles.rowOn]} onPress={() => choose(t.id, t.tagId)}>
                    <View style={[styles.dot, { backgroundColor: tag?.color ?? C.line }]} />
                    <Text style={styles.rowText} numberOfLines={1}>
                      {t.title}
                    </Text>
                    {t.due && <Text style={styles.muted}>{dueLabel(t.due, today)}</Text>}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, marginBottom: 14 },
  chipText: { color: C.ink, flexShrink: 1 },
  caret: { color: C.inkSoft },
  dot: { width: 12, height: 12, borderRadius: 6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(30,22,15,0.45)' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingBottom: 24 },
  h: { fontSize: 20, fontWeight: '800', color: C.ink, marginBottom: 10 },
  label: { fontWeight: '700', color: C.ink, marginTop: 14, marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 8, borderRadius: 12 },
  rowOn: { backgroundColor: C.line },
  rowText: { flex: 1, color: C.ink, fontSize: 15, fontWeight: '600' },
  muted: { color: C.inkSoft, fontSize: 12 },
});
