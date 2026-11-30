import { useIsFocused } from 'expo-router';
import React from 'react';
import FocusScreen from '../../screens/FocusScreen';

// The Bench. Tabs stay mounted, so we tell the screen when it's really on screen
// (props and the idle timer stop while you're on another tab).
export default function BenchRoute() {
  const isFocused = useIsFocused();
  return <FocusScreen isFocused={isFocused} />;
}
