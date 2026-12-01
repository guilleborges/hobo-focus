// The ONE door to the home screen widget's native code (react-native-android-widget).
// Expo Go doesn't include that native code, and importing the library there would crash,
// so everything here first checks that the native module exists. No module = quietly do nothing.

import React from 'react';
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

import type { State } from '../state/store';
import { WIDGET_NAME, widgetKey, widgetModel } from './model';

type WidgetLib = typeof import('react-native-android-widget');

let lib: WidgetLib | null | undefined; // undefined = not checked yet

/** Is the widget's native code in this app? (Dev/release build: yes. Expo Go, iOS, web, tests: no.) */
export function widgetsAvailable(): boolean {
  return widgetLib() !== null;
}

function widgetLib(): WidgetLib | null {
  if (lib !== undefined) return lib;
  lib = null;
  try {
    if (Platform.OS !== 'android') return lib;
    const hasNative = TurboModuleRegistry.get('AndroidWidget') != null || NativeModules.AndroidWidget != null;
    if (hasNative) lib = require('react-native-android-widget') as WidgetLib;
  } catch {
    lib = null;
  }
  return lib;
}

/** Called once from the app entry (index.ts): lets Android draw the widget even when the app is closed. */
export function registerWidgetHandler(): void {
  const w = widgetLib();
  if (!w) return;
  try {
    const { widgetTaskHandler } = require('./taskHandler') as typeof import('./taskHandler');
    w.registerWidgetTaskHandler(widgetTaskHandler);
  } catch {
    // Never let the widget stop the app from starting.
  }
}

let lastKey: string | null = null;

/** Redraw every Hobodoro widget on the home screen from the app's current state (skipped if nothing changed). */
export function updateWidgets(s: Pick<State, 'active' | 'activeBuddy' | 'hoboName'>, now = Date.now()): void {
  const w = widgetLib();
  if (!w) return;
  const model = widgetModel(s, now);
  const key = widgetKey(model);
  if (key === lastKey) return;
  lastKey = key;
  try {
    const { HoboWidget } = require('./HoboWidget') as typeof import('./HoboWidget');
    w.requestWidgetUpdate({
      widgetName: WIDGET_NAME,
      renderWidget: (info) => React.createElement(HoboWidget, { model, width: info.width, height: info.height }),
    }).catch(() => {
      lastKey = null; // try again next time
    });
  } catch {
    lastKey = null;
  }
}
