// Runs in the background when Android asks for the widget (added, resized, phone restarted,
// every 30 minutes, or tapped). The app may be closed, so it reads the SAVED state.
// Loaded only through native.ts (after checking the native module exists).

import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { readSavedState } from '../state/store';
import { HoboWidget } from './HoboWidget';
import { widgetModel } from './model';

export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps): Promise<void> {
  if (widgetAction === 'WIDGET_DELETED') return;
  // Taps use OPEN_URI deep links (handled by Android), so every other action just redraws.
  const s = await readSavedState();
  renderWidget(<HoboWidget model={widgetModel(s, Date.now())} width={widgetInfo.width} height={widgetInfo.height} />);
}
