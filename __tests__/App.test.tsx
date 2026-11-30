import { render, screen } from '@testing-library/react-native';
import React from 'react';
import FocusScreen from '../src/screens/FocusScreen';
import { StoreProvider } from '../src/state/store';
import { TimerProvider } from '../src/state/timer';

// App.tsx is gone (Expo Router now). Render the Bench screen inside the same providers.
it('loads and shows the bench screen', async () => {
  await render(
    <StoreProvider>
      <TimerProvider>
        <FocusScreen />
      </TimerProvider>
    </StoreProvider>,
  );
  expect(await screen.findByText('Start hustling')).toBeTruthy();
  expect(screen.getByText('Sir Reginald')).toBeTruthy();
});
