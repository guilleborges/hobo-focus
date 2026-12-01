import { useIsFocused } from 'expo-router';
import React from 'react';
import FocusScreen from '../../screens/FocusScreen';
import WidgetStartLink from '../../widget/WidgetStartLink';

// The Bench. Tabs stay mounted, so we tell the screen when it's really on screen
// (props and the idle timer stop while you're on another tab).
// The widget's "Start focus" link (hobodoro://?start=focus) lands here too.
export default function BenchRoute() {
  const isFocused = useIsFocused();
  return (
    <>
      <FocusScreen isFocused={isFocused} />
      <WidgetStartLink />
    </>
  );
}
