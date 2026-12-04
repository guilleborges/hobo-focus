// Tasks tab: a to-do list with tags, due dates, subtasks and repeats.
// Sections: Overdue, Today, Upcoming, No date, Done (collapsed).

import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import TagManager from '../components/TagManager';
import TaskEditor, { Chip } from '../components/TaskEditor';
import { playSfx } from '../sound/sfx';
import { Task, useStore } from '../state/store';
import { SectionId, dayKey, dueLabel, sectionOf } from '../tasks/logic';
import { Palette, shadow, useTheme, useThemedStyles } from '../theme';
import { UiIcon, type UiIconName } from '../art/ui/Icons';

const SECTION_TITLES: Record<SectionId, string> = {
  overdue: 'Overdue',
  today: 'Today',
  upcoming: 'Upcoming',
  nodate: 'No date',
  done: 'Done',
};
const ORDER: SectionId[] = ['overdue', 'today', 'upcoming', 'nodate', 'done'];

export default function TasksScreen() {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const today = dayKey(Date.now());
  const [filter, setFilter] = useState<string | null>(null); // tag id, or null = all
  const [showDone, setShowDone] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null); // expanded row
  const [editing, setEditing] = useState<Task | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const tagsById = useMemo(() => new Map(state.tags.map((t) => [t.id, t])), [state.tags]);

  // Group tasks into sections (sorted by due date, newest done first)
  const groups = useMemo(() => {
    const g: Record<SectionId, Task[]> = { overdue: [], today: [], upcoming: [], nodate: [], done: [] };
    for (const t of state.tasks) {
      if (filter && t.tagId !== filter) continue;
      g[sectionOf(t, today)].push(t);
    }
    const byDue = (a: Task, b: Task) => (a.due ?? '').localeCompare(b.due ?? '') || a.createdAt - b.createdAt;
    g.overdue.sort(byDue);
    g.upcoming.sort(byDue);
    g.today.sort(byDue);
    g.nodate.sort((a, b) => a.createdAt - b.createdAt);
    g.done.sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
    return g;
  }, [state.tasks, filter, today]);

  const sections = ORDER.filter((id) => groups[id].length > 0).map((id) => ({
    id,
    count: groups[id].length,
    data: id === 'done' && !showDone ? [] : groups[id],
  }));

  const openEditor = (task: Task | null) => {
    setEditing(task);
    setEditorOpen(true);
  };

  const toggleDone = (t: Task) => {
    if (!t.done) playSfx('task_done');
    dispatch({ type: 'TOGGLE_TASK', id: t.id, at: Date.now() });
  };

  const confirmDelete = (t: Task) =>
    Alert.alert('Delete task?', `"${t.title}" will be gone. Your focus history stays.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => dispatch({ type: 'DELETE_TASK', id: t.id }) },
    ]);

  const focusOnThis = (t: Task) => {
    dispatch({ type: 'SET_FOCUS_ON', taskId: t.id, tagId: t.tagId });
    router.navigate('/');
  };

  const renderTask = ({ item: t }: { item: Task }) => {
    const tag = t.tagId ? tagsById.get(t.tagId) : undefined;
    const subsDone = t.subtasks.filter((s) => s.done).length;
    const overdue = !t.done && !!t.due && t.due < today;
    const open = openId === t.id;
    return (
      <View style={[styles.card, t.done && { opacity: 0.6 }]}>
        <View style={styles.cardTop}>
          <Pressable hitSlop={10} onPress={() => toggleDone(t)} accessibilityRole="checkbox" accessibilityState={{ checked: t.done }} accessibilityLabel={`Mark "${t.title}" done`}>
            <View style={[styles.check, t.done && styles.checkOn]}>{t.done && <UiIcon name="check" size={18} onColor color={C.onAccent} />}</View>
          </Pressable>
          <Pressable style={{ flex: 1 }} onPress={() => setOpenId(open ? null : t.id)} onLongPress={() => openEditor(t)}>
            <Text style={[styles.title, t.done && styles.struck]}>{t.title}</Text>
            <View style={styles.meta}>
              {tag && (
                <View style={[styles.tagPill, { backgroundColor: tag.color }]}>
                  <Text style={styles.tagPillText}>{tag.name}</Text>
                </View>
              )}
              {t.due && <Text style={[styles.metaText, overdue && styles.late]}>{overdue ? `Fashionably late · ${dueLabel(t.due, today)}` : dueLabel(t.due, today)}</Text>}
              {t.repeat !== 'none' && (
                <View style={styles.metaRow}>
                  <UiIcon name="repeat" size={15} />
                  <Text style={styles.metaText}>{t.repeat === 'daily' ? 'daily' : 'weekly'}</Text>
                </View>
              )}
              {t.subtasks.length > 0 && (
                <View style={styles.metaRow}>
                  <UiIcon name="subtasks" size={15} />
                  <Text style={styles.metaText}>
                    {subsDone}/{t.subtasks.length}
                  </Text>
                </View>
              )}
            </View>
          </Pressable>
        </View>

        {open && (
          <View style={styles.more}>
            {t.subtasks.map((st) => (
              <Pressable
                key={st.id}
                style={styles.subRow}
                onPress={() => dispatch({ type: 'TOGGLE_SUBTASK', taskId: t.id, subId: st.id })}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: st.done }}
              >
                <UiIcon name={st.done ? 'boxOn' : 'boxOff'} size={22} />
                <Text style={[styles.subText, st.done && styles.struck]}>{st.title}</Text>
              </Pressable>
            ))}
            <View style={styles.actions}>
              {!t.done && <Action icon="focus" label="Focus on this" onPress={() => focusOnThis(t)} strong />}
              {!t.done && <Action icon="postpone" label="Delegate to Tomorrow-Me" onPress={() => dispatch({ type: 'POSTPONE_TASK', id: t.id, at: Date.now() })} />}
              <Action icon="edit" label="Edit" onPress={() => openEditor(t)} />
              <Action icon="delete" label="Delete" onPress={() => confirmDelete(t)} danger />
            </View>
          </View>
        )}
      </View>
    );
  };

  const empty = state.tasks.length === 0;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Text style={styles.h1}>Tasks</Text>
        <Pressable style={styles.tagsBtn} onPress={() => setTagsOpen(true)}>
          <UiIcon name="tag" size={20} />
          <Text style={styles.tagsBtnText}>Tags</Text>
        </Pressable>
      </View>

      {state.tags.length > 0 && (
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            <Chip label="All" on={filter === null} onPress={() => setFilter(null)} />
            {state.tags.map((t) => (
              <Chip key={t.id} label={t.name} color={t.color} on={filter === t.id} onPress={() => setFilter(filter === t.id ? null : t.id)} />
            ))}
          </ScrollView>
        </View>
      )}

      {empty ? (
        <View style={styles.empty}>
          <UiIcon name="clipboard" size={64} />
          <Text style={styles.emptyText}>No tasks. Sir Reginald calls this "a clear strategic vision".</Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(t) => t.id}
          renderItem={renderTask}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.list}
          initialNumToRender={15}
          windowSize={7}
          ListEmptyComponent={<Text style={styles.muted}>Nothing with this tag. Suspiciously tidy.</Text>}
          renderSectionHeader={({ section }) =>
            section.id === 'done' ? (
              <Pressable onPress={() => setShowDone((v) => !v)} style={styles.sectionRow}>
                <Text style={styles.section}>
                  {showDone ? '▾' : '▸'} Done ({section.count})
                </Text>
              </Pressable>
            ) : (
              <Text style={[styles.section, section.id === 'overdue' && styles.late]}>
                {SECTION_TITLES[section.id]} ({section.count})
              </Text>
            )
          }
        />
      )}

      {/* Big add button, easy to reach with a thumb */}
      <Pressable style={({ pressed }) => [styles.fab, pressed && { backgroundColor: C.accentDark }]} onPress={() => openEditor(null)} accessibilityLabel="New task">
        <UiIcon name="add" size={20} onColor color={C.onAccent} />
        <Text style={styles.fabText}>New task</Text>
      </Pressable>

      <TaskEditor visible={editorOpen} task={editing} defaultTagId={filter} onClose={() => setEditorOpen(false)} />
      <TagManager visible={tagsOpen} onClose={() => setTagsOpen(false)} />
    </View>
  );
}

function Action({ icon, label, onPress, strong, danger }: { icon?: UiIconName; label: string; onPress: () => void; strong?: boolean; danger?: boolean }) {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable style={[styles.action, strong && styles.actionStrong]} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      {icon && <UiIcon name={icon} size={18} onColor={strong} color={strong ? C.onAccent : undefined} />}
      <Text style={[styles.actionText, strong && { color: C.onAccent }, danger && { color: C.danger }]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  h1: { fontSize: 28, fontWeight: '800', color: C.ink },
  tagsBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  tagsBtnText: { fontWeight: '700', color: C.ink },
  filters: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  list: { paddingHorizontal: 16, paddingBottom: 110 },
  section: { fontSize: 15, fontWeight: '800', color: C.inkSoft, marginTop: 14, marginBottom: 6 },
  sectionRow: { paddingVertical: 2 },
  late: { color: C.danger },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 12, marginBottom: 8, ...shadow },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: C.inkSoft, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: C.green, borderColor: C.green },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  struck: { textDecorationLine: 'line-through', color: C.inkSoft },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 },
  metaText: { fontSize: 12, color: C.inkSoft, fontWeight: '600' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  tagPill: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  tagPillText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  more: { marginTop: 10, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  subText: { flex: 1, color: C.ink, fontSize: 15 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 16, borderWidth: 1, borderColor: C.line },
  actionStrong: { backgroundColor: C.accent, borderColor: C.accent },
  actionText: { fontWeight: '700', color: C.ink, fontSize: 13 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyText: { color: C.inkSoft, textAlign: 'center', marginTop: 8, fontSize: 15 },
  muted: { color: C.inkSoft, textAlign: 'center', marginTop: 24 },
  fab: { flexDirection: 'row', alignItems: 'center', gap: 8, position: 'absolute', right: 16, bottom: 16, backgroundColor: C.accent, paddingHorizontal: 22, paddingVertical: 16, borderRadius: 30, ...shadow, elevation: 5 },
  fabText: { color: C.onAccent, fontWeight: '800', fontSize: 16 },
});
