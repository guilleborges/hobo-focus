// App entry. Loads Expo Router as usual, then registers the home screen widget's
// background handler (only in builds that have the widget's native code; Expo Go skips it).
import 'expo-router/entry';

import { registerWidgetHandler } from './src/widget/native';

registerWidgetHandler();
