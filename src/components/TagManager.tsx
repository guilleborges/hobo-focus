// Pop-up to create, rename, recolor and delete tags.

import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { playSfx } from '../sound/sfx';
import { Tag, useStore } from '../state/store';
import { newId } from '../tasks/logic';
import { Palette, TAG_COLORS, useTheme, useThemedStyles } from '../theme';
import { UiIcon } from '../art/ui/Icons';

const NAME_MAX = 24;

function Swatches({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.swatches}>
      {TAG_COLORS.map((c) => (
        <Pressable
          key={c}
          hitSlop={4}
          onPress={() => onPick(c)}
          style={[styles.swatch, { backgroundColor: c }, value === c && styles.swatchOn]}
          accessibilityLabel={`Color ${c}`}
        />
      ))}
    </View>
  );
}

function TagRow({ tag }: { tag: Tag }) {
  const styles = useThemedStyles(makeStyles);
  const { dispatch } = useStore();
  const [name, setName] = useState(tag.name);
  const [open, setOpen] = useState(false);

  const confirmDelete = () =>
    Alert.alert(`Delete "${tag.name}"?`, 'Tasks keep going without it. Old sessions show as "Untagged" in your stats.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => dispatch({ type: 'DELETE_TAG', id: tag.id }) },
    ]);

  return (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        <Pressable onPress={() => setOpen((o) => !o)} style={[styles.bigDot, { backgroundColor: tag.color }]} accessibilityLabel="Change color" />
        <TextInput
          style={styles.nameInput}
          value={name}
          onChangeText={setName}
          maxLength={NAME_MAX}
          onEndEditing={() => {
            if (name.trim()) dispatch({ type: 'UPDATE_TAG', id: tag.id, name });
            else setName(tag.name); // empty name: put the old one back
          }}
        />
        <Pressable hitSlop={10} onPress={confirmDelete} accessibilityLabel="Delete tag">
          <UiIcon name="delete" size={24} style={styles.del} />
        </Pressable>
      </View>
      {open && (
        <Swatches
          value={tag.color}
          onPick={(color) => {
            dispatch({ type: 'UPDATE_TAG', id: tag.id, color });
            setOpen(false);
          }}
        />
      )}
    </View>
  );
}

export default function TagManager({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, dispatch } = useStore();
  const [name, setName] = useState('');
  // New tags get the next unused color by default
  const used = new Set(state.tags.map((t) => t.color));
  const [color, setColor] = useState<string | null>(null);
  const pick = color ?? TAG_COLORS.find((c) => !used.has(c)) ?? TAG_COLORS[state.tags.length % TAG_COLORS.length];

  const add = () => {
    if (!name.trim()) return;
    dispatch({ type: 'ADD_TAG', tag: { id: newId(), name, color: pick } });
    playSfx('tag_created');
    setName('');
    setColor(null);
  };

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <Text style={styles.h}>Tags</Text>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 340 }}>
            {state.tags.length === 0 && <Text style={styles.muted}>No tags yet. Sir Reginald files everything under "Important".</Text>}
            {state.tags.map((t) => (
              <TagRow key={t.id} tag={t} />
            ))}
          </ScrollView>

          <Text style={styles.label}>New tag</Text>
          <View style={styles.rowTop}>
            <View style={[styles.bigDot, { backgroundColor: pick }]} />
            <TextInput
              style={[styles.nameInput, styles.newInput]}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Homework, Work, Reading"
              placeholderTextColor={C.inkSoft}
              maxLength={NAME_MAX}
              onSubmitEditing={add}
              returnKeyType="done"
            />
            <Pressable style={[styles.add, !name.trim() && { opacity: 0.4 }]} onPress={add} disabled={!name.trim()}>
              <Text style={styles.addText}>Add</Text>
            </Pressable>
          </View>
          <Swatches value={pick} onPick={setColor} />

          <Pressable style={styles.done} onPress={onClose}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30,22,15,0.45)' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16 },
  h: { fontSize: 20, fontWeight: '800', color: C.ink, marginBottom: 8 },
  label: { fontWeight: '700', color: C.ink, marginTop: 14, marginBottom: 6 },
  muted: { color: C.inkSoft, fontSize: 13, marginVertical: 8 },
  row: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.line },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bigDot: { width: 28, height: 28, borderRadius: 14 },
  nameInput: { flex: 1, color: C.ink, fontSize: 15, fontWeight: '700', paddingVertical: 8 },
  newInput: { borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, backgroundColor: C.field, fontWeight: '400' },
  del: { marginHorizontal: 4 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingVertical: 10 },
  swatch: { width: 32, height: 32, borderRadius: 16 },
  swatchOn: { borderWidth: 3, borderColor: C.ink },
  add: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: C.accent },
  addText: { color: C.onAccent, fontWeight: '800' },
  done: { marginTop: 6, padding: 14, alignItems: 'center', borderRadius: 16, borderWidth: 1, borderColor: C.line },
  doneText: { fontWeight: '800', color: C.ink },
});
