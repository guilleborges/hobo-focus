// Wallpaper export: capture the on-screen portrait, save it to the gallery or share it.
// Spec: docs/specs/phase-3a.md section 1. Every function here fails softly (no crashes).

import { File } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** Saved image size in pixels (portrait phone). */
export const WALLPAPER = { width: 1080, height: 2340 } as const;

/** Captures the preview view as a 1080 x 2340 PNG temp file. Null if it failed. */
export async function captureWallpaper(ref: RefObject<ComponentRef<typeof View> | null>): Promise<string | null> {
  try {
    return await captureRef(ref, { format: 'png', width: WALLPAPER.width, height: WALLPAPER.height, result: 'tmpfile' });
  } catch {
    return null;
  }
}

export type SaveResult = 'saved' | 'denied' | 'blocked' | 'error';

/**
 * Saves the image to the gallery. Asks for write-only photo permission first.
 * 'denied' = can ask again later; 'blocked' = denied for good (phone settings only).
 */
export async function saveToGallery(uri: string): Promise<SaveResult> {
  try {
    const perm = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
    if (!perm.granted) return perm.canAskAgain ? 'denied' : 'blocked';
    await MediaLibrary.Asset.create(uri);
    return 'saved';
  } catch {
    return 'error';
  }
}

/** Opens the share sheet with the image. False if sharing isn't possible or failed. */
export async function shareImage(uri: string, dialogTitle: string): Promise<boolean> {
  try {
    if (!(await Sharing.isAvailableAsync())) return false;
    await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle });
    return true;
  } catch {
    return false;
  }
}

/** Deletes a temp capture file (ignores errors). */
export function deleteTemp(uri: string | null) {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {}
}

// A shared capture can't be deleted right after shareAsync: on Android the receiving app may
// still be reading it. So it is kept, and deleted the next time the screen opens or captures.
let sharedLeftover: string | null = null;

/** Remembers a shared capture, to delete later (see cleanSharedLeftover). */
export function keepSharedCapture(uri: string) {
  if (sharedLeftover && sharedLeftover !== uri) deleteTemp(sharedLeftover);
  sharedLeftover = uri;
}

/** Deletes the last shared capture (if any). */
export function cleanSharedLeftover() {
  deleteTemp(sharedLeftover);
  sharedLeftover = null;
}
