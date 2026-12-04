// Phase 3a "looks": the custom background photo (Pro) and which look is shown right now.
// Spec: docs/specs/phase-3a.md sections 2 and 3.
// File helpers never throw: a failed copy or delete must never break the app.

import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { PaletteId } from '../theme';
import { isPro } from './pro';
import type { ProSource } from './proSource';

/** The few state fields these helpers need. */
interface LookFields {
  entitlements: { pro: boolean; source: ProSource | null };
  settings: { palette: PaletteId; bgUri: string | null };
}

/** The background photo the scene should show (undefined = the park). Ex-Pro: saved but hidden. */
export function shownBackground(s: LookFields): string | undefined {
  return isPro(s) && s.settings.bgUri ? s.settings.bgUri : undefined;
}

/** The palette to show. Ex-Pro: saved but the park colors come back. */
export function shownPalette(s: LookFields): PaletteId {
  return isPro(s) ? s.settings.palette : 'park';
}

/** Shown when the looks can't change because a focus session is running. */
export const onDuty = (name: string) => `${name} doesn't pose while on duty.`;

const BG_FOLDER = 'backgrounds';

export type PickResult = { kind: 'picked'; uri: string } | { kind: 'cancel' } | { kind: 'error' };

/**
 * Opens the system photo picker (crop 4:3, like the Bench scene) and copies the photo
 * into the app's document folder, so it survives the picker's cache being cleared.
 * Android's system photo picker needs no permission.
 */
export async function pickBackground(now = Date.now()): Promise<PickResult> {
  let picked: ImagePicker.ImagePickerResult;
  try {
    picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.8 });
  } catch {
    return { kind: 'error' };
  }
  if (picked.canceled || !picked.assets?.[0]?.uri) return { kind: 'cancel' };
  try {
    const dir = new Directory(Paths.document, BG_FOLDER);
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    const dest = new File(dir, `bg-${now}.jpg`);
    await new File(picked.assets[0].uri).copy(dest);
    return { kind: 'picked', uri: dest.uri };
  } catch {
    return { kind: 'error' };
  }
}

/** Deletes a copied background (only files inside our own backgrounds folder). */
export function deleteBackground(uri: string | null | undefined) {
  if (!uri || !uri.includes(`/${BG_FOLDER}/`)) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {}
}

/** Is the saved background file still there? (App data cleared, file deleted...) */
export function backgroundExists(uri: string): boolean {
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

/**
 * Deletes leftover copies in the backgrounds folder (anything that isn't the current photo).
 * Leftovers can appear if the app closed between copying a new photo and dropping the old one.
 * Run once at startup, after the saved data loaded.
 */
export function cleanOrphanBackgrounds(keep: string | null) {
  try {
    const dir = new Directory(Paths.document, BG_FOLDER);
    if (!dir.exists) return;
    // Compare by file name only, so a small difference in how the path is written never deletes the real photo
    const keepName = keep ? fileName(keep) : null;
    for (const item of dir.list()) {
      if (item instanceof File && fileName(item.uri) !== keepName) deleteBackground(item.uri);
    }
  } catch {}
}

const fileName = (uri: string) => decodeURIComponent(uri.split('/').pop() ?? '');
