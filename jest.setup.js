jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Error: 'error', Warning: 'warning' },
}));
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, status: 'granted' })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, status: 'granted' })),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('notif-id')),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  cancelAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve()),
  dismissNotificationAsync: jest.fn(() => Promise.resolve()),
  getPresentedNotificationsAsync: jest.fn(() => Promise.resolve([])),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  AndroidImportance: { MAX: 7, HIGH: 6, DEFAULT: 5, LOW: 4, MIN: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
}));
// SVG art: draw a plain View instead of parsing the big SVG strings (faster, no native code in tests).
jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const actual = jest.requireActual('react-native-svg');
  const SvgXml = ({ width, height }) => React.createElement(View, { testID: 'svg-art', style: { width, height } });
  return { ...actual, SvgXml };
});
// Phase 3a: looks and wallpaper (files, photo picker, gallery, sharing, screenshots)
jest.mock('expo-file-system', () => {
  class Directory {
    constructor(...parts) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
      this.exists = true;
    }
    create() {}
    delete() {}
  }
  class File {
    constructor(...parts) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
      this.exists = true;
    }
    copy() {
      return Promise.resolve();
    }
    delete() {}
  }
  return { File, Directory, Paths: { document: new Directory('file:///docs'), cache: new Directory('file:///cache') } };
});
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(() => Promise.resolve({ canceled: true, assets: null })),
}));
jest.mock('expo-media-library', () => ({
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true, status: 'granted' })),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true, status: 'granted' })),
  Asset: { create: jest.fn(() => Promise.resolve({ id: 'asset-1' })) },
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(() => Promise.resolve('file:///tmp/capture.png')),
  releaseCapture: jest.fn(),
}));
// Phase 3b: home screen widget (native code, dev builds only). Tests never draw real widgets.
jest.mock('react-native-android-widget', () => {
  const none = () => null;
  return {
    FlexWidget: none,
    SvgWidget: none,
    TextWidget: none,
    ImageWidget: none,
    registerWidgetTaskHandler: jest.fn(),
    requestWidgetUpdate: jest.fn(() => Promise.resolve()),
    requestWidgetUpdateById: jest.fn(() => Promise.resolve()),
    getWidgetInfo: jest.fn(() => Promise.resolve([])),
  };
});
// Phase 3b: app blocker (local native module, dev builds only). Default: not in the app (like Expo Go).
// A test can make it "available" with loadAppBlocker.mockReturnValue({...}) + _resetBlockerForTests().
jest.mock('./modules/app-blocker', () => ({
  loadAppBlocker: jest.fn(() => null),
}));
