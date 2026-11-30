import { render, screen } from '@testing-library/react-native';
import React from 'react';
import App from '../App';

it('loads and shows the bench screen', async () => {
  await render(<App />);
  expect(await screen.findByText('Start hustling')).toBeTruthy();
  expect(screen.getByText('Sir Reginald')).toBeTruthy();
});
