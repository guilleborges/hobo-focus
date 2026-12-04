// Pop-up sheet to add or edit a task: title, tag, due date, repeat, subtasks.

import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { playSfx } from '../sound/sfx';
import { useStore } from '../state/store';
import { Repeat, SubTask, TASK_TITLE_MAX, Task, addDays, dayKey, dueLabel, newId } from '../tasks/logic';
import { Palette, useTheme, useThemedStyles } from '../theme';
import { UiIcon } from '../art/ui/Icons';
import DayPicker from './DayPicker';

interface Props {
  visible: boolean;
  task: Task | null; // null = new task
  defaultTagId?: string | null;
  onClose: () => void;
}

export default function TaskEditor({ visible, task, defaultTagId = null, onClose }: Props) {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const today = dayKey(Date.now());
  const [title, setTitle] = useState('');
  const [tagId, setTagId] = useState<string | null>(null);
  const [due, setDue] = useState<string | null>(null);
  const [repeat, setRepeat] = useState<Repeat>('none');
  const [subtasks, setSubtasks] = useState<SubTask[]>([]);
  const [newSub, setNewSub] = useState('');
  const [picking, setPicking] = useState(false);

  // Fill the form each time it opens
  useEffect(() => {
    if (!visible) return;
    setTitle(task?.title ?? '');
    setTagId(task ? task.tagId : defaultTagId);
    setDue(task?.due ?? null);
    setRepeat(task?.repeat ?? 'none');
    setSubtasks(task?.subtasks ?? []);
    setNewSub('');
    setPicking(false);
  }, [visible, task, defaultTagId]);

  const addSub = () => {
    const t = newSub.trim();
    if (!t) return;
    setSubtasks((s) => [...s, { id: newId(), title: t.slice(0, TASK_TITLE_MAX), done: false }]);
    setNewSub('');
  };

  const canSave = title.trim().length > 0;
  const save = () => {
    if (!canSave) return;
    // A half-typed subtask still counts
    const subs = newSub.trim() ? [...subtasks, { id: newId(), title: newSub.trim().slice(0, TASK_TITLE_MAX), done: false }] : subtasks;
    const fields = { title, tagId, due, repeat, subtasks: subs };
    if (task) dispatch({ type: 'UPDATE_TASK', id: task.id, changes: fields });
    else dispatch({ type: 'ADD_TASK', task: { id: newId(), done: false, doneAt: null, createdAt: Date.now(), ...fields } });
    playSfx('button_tap');
    onClose();
  };

  const dueOptions: { label: string; value: string | null }[] = [
    { label: 'No date', value: null },
    { label: 'Today', value: today },
    { label: 'Tomorrow', value: addDays(today, 1) },
    { label: 'Next week', value: addDays(today, 7) },
  ];
  const customDue = due !== null && !dueOptions.some((o) => o.value === due);

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
            <Text style={styles.h}>{task ? 'Edit task' : 'New task'}</Text>
            <Text style={[styles.label, { marginTop: 0 }]}>Task</Text>
            <TextInput
              accessibilityLabel="Task"
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="What needs doing?"
              placeholderTextColor={C.inkSoft}
              maxLength={TASK_TITLE_MAX}
              autoFocus={!task}
              returnKeyType="done"
              onSubmitEditing={save}
            />

            <Text style={styles.label}>Tag</Text>
            <View style={styles.chips}>
              <Chip label="None" on={tagId === null} onPress={() => setTagId(null)} />
              {state.tags.map((t) => (
                <Chip key={t.id} label={t.name} color={t.color} on={tagId === t.id} onPress={() => setTagId(t.id)} />
              ))}
            </View>
            {state.tags.length === 0 && <Text style={styles.muted}>No tags yet. Make some with the "Tags" button.</Text>}

            <Text style={styles.label}>Due</Text>
            <View style={styles.chips}>
              {dueOptions.map((o) => (
                <Chip key={o.label} label={o.label} on={!picking && due === o.value} onPress={() => { setDue(o.value); setPicking(false); }} />
              ))}
              <Chip label={customDue ? dueLabel(due!, today) : 'Pick day'} on={picking || customDue} onPress={() => setPicking((p) => !p)} />
            </View>
            {picking && (
              <DayPicker
                value={due}
                today={today}
                onPick={(k) => {
                  setDue(k);
                  setPicking(false);
                }}
              />
            )}

            <Text style={styles.label}>Repeat</Text>
            <View style={styles.chips}>
              {(['none', 'daily', 'weekly'] as const).map((r) => (
                <Chip key={r} label={r === 'none' ? 'Never' : r === 'daily' ? 'Every day' : 'Every week'} on={repeat === r} onPress={() => setRepeat(r)} />
              ))}
            </View>

            <Text style={styles.label}>Subtasks</Text>
            {subtasks.map((st) => (
              <View key={st.id} style={styles.subRow}>
                <Pressable
                  hitSlop={8}
                  onPress={() => setSubtasks((s) => s.map((x) => (x.id === st.id ? { ...x, done: !x.done } : x)))}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: st.done }}
                  accessibilityLabel={`Subtask done: ${st.title}`}
                >
                  <UiIcon name={st.done ? 'boxOn' : 'boxOff'} size={24} />
                </Pressable>
                <Text style={[styles.subText, st.done && styles.struck]}>{st.title}</Text>
                <Pressable hitSlop={10} onPress={() => setSubtasks((s) => s.filter((x) => x.id !== st.id))} accessibilityLabel="Remove subtask">
                  <UiIcon name="close" size={20} style={styles.remove} />
                </Pressable>
              </View>
            ))}
            <View style={styles.subRow}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                value={newSub}
                onChangeText={setNewSub}
                placeholder="Add a subtask"
                placeholderTextColor={C.inkSoft}
                maxLength={TASK_TITLE_MAX}
                onSubmitEditing={addSub}
                blurOnSubmit={false}
                returnKeyType="next"
              />
              <Pressable style={styles.addSub} onPress={addSub}>
                <Text style={styles.addSubText}>Add</Text>
              </Pressable>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable style={styles.ghost} onPress={onClose}>
              <Text style={styles.ghostText}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.save, !canSave && { opacity: 0.4 }]} onPress={save} disabled={!canSave}>
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A small round option button. `color` = tag color dot. */
export function Chip({ label, on, onPress, color }: { label: string; on: boolean; onPress: () => void; color?: string }) {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable style={[styles.chip, on && { backgroundColor: color ?? C.ink, borderColor: color ?? C.ink }]} onPress={onPress}>
      {color && !on && <View style={[styles.dot, { backgroundColor: color }]} />}
      <Text style={[styles.chipText, on && { color: color ? '#fff' : C.onAccent }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30,22,15,0.45)' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, maxHeight: '88%' },
  h: { fontSize: 20, fontWeight: '800', color: C.ink, marginBottom: 10 },
  label: { fontWeight: '700', color: C.ink, marginTop: 12, marginBottom: 6 },
  muted: { color: C.inkSoft, fontSize: 12 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, color: C.ink, backgroundColor: C.field, fontSize: 15, marginBottom: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, maxWidth: 200 },
  chipText: { fontWeight: '700', color: C.ink, fontSize: 13 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  subText: { flex: 1, color: C.ink, fontSize: 15 },
  struck: { textDecorationLine: 'line-through', color: C.inkSoft },
  remove: { marginHorizontal: 4 },
  addSub: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, backgroundColor: C.line },
  addSubText: { fontWeight: '800', color: C.ink },
  footer: { flexDirection: 'row', gap: 10, marginTop: 10 },
  ghost: { flex: 1, padding: 14, alignItems: 'center', borderRadius: 16, borderWidth: 1, borderColor: C.line },
  ghostText: { fontWeight: '700', color: C.inkSoft },
  save: { flex: 2, padding: 14, alignItems: 'center', borderRadius: 16, backgroundColor: C.accent },
  saveText: { color: C.onAccent, fontWeight: '800', fontSize: 16 },
});
