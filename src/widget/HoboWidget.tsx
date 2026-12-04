// The home screen widget's look (react-native-android-widget components, NOT normal React Native views).
// Only loaded through src/widget/native.ts, after checking the native module exists,
// because importing the library in Expo Go would crash.
// Look: park-colored card, buddy on the bench on the left, text + button on the right.

import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

import { WIDGET_ART_RATIO, widgetArtSvg } from './art';
import { OPEN_BENCH_URI, WidgetModel } from './model';

const C = {
  skyTop: '#BFE0EE',
  grass: '#86A866',
  ink: '#3B2F25',
  button: '#D9663B',
  onButton: '#FFF8EC',
} as const;

type Props = { model: WidgetModel; width: number; height: number };

export function HoboWidget({ model, width, height }: Props) {
  const pad = 8;
  const artH = Math.max(40, height - pad * 2);
  const artW = Math.min(Math.round(artH * WIDGET_ART_RATIO), Math.round(width * 0.45));
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: OPEN_BENCH_URI }}
      accessibilityLabel={model.title}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        padding: pad,
        borderRadius: 20,
        backgroundGradient: { from: C.skyTop, to: C.grass, orientation: 'TOP_BOTTOM' },
      }}
    >
      <SvgWidget svg={widgetArtSvg(model.pose, model.buddyId, model.hat)} style={{ width: artW, height: Math.round(artW / WIDGET_ART_RATIO) }} />
      <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'column', justifyContent: 'center', paddingLeft: 8 }}>
        <TextWidget text={model.title} maxLines={3} truncate="END" style={{ fontSize: 15, fontWeight: '700', color: C.ink }} />
        {model.button && (
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: model.button.uri }}
            accessibilityLabel={model.button.label}
            style={{ marginTop: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: C.button }}
          >
            <TextWidget text={model.button.label} style={{ fontSize: 14, fontWeight: '800', color: C.onButton }} />
          </FlexWidget>
        )}
      </FlexWidget>
    </FlexWidget>
  );
}
