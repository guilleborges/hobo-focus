import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import LogScreen from '../src/screens/LogScreen';
import TasksScreen from '../src/screens/TasksScreen';
import { StoreProvider } from '../src/state/store';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn() } }));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));

beforeEach(async () => {
  await AsyncStorage.clear();
});

const renderTasks = () =>
  render(
    <StoreProvider>
      <TasksScreen />
    </StoreProvider>,
  );

it('Tasks screen shows the empty state', async () => {
  await renderTasks();
  expect(await screen.findByText(/a clear strategic vision/)).toBeTruthy();
});

it('adds a task through the editor', async () => {
  await renderTasks();
  await fireEvent.press(screen.getByLabelText('New task'));
  await fireEvent.changeText(screen.getByPlaceholderText('What needs doing?'), 'Polish the monocle');
  await fireEvent.press(screen.getByText('Today'));
  await fireEvent.press(screen.getByText('Save'));
  expect(await screen.findByText('Polish the monocle')).toBeTruthy();
  expect(screen.getByText('Today (1)')).toBeTruthy();
  expect(screen.queryByText(/a clear strategic vision/)).toBeNull();
});

it('Log screen shows a deleted tag as Untagged', async () => {
  const now = Date.now();
  await AsyncStorage.setItem(
    'hobodoro-state-v1',
    JSON.stringify({
      tags: [{ id: 'work', name: 'Work', color: '#123456' }],
      sessions: [
        { id: '1', startedAt: now, minutes: 25, success: true, itemId: 'sock', tagId: 'work' },
        { id: '2', startedAt: now, minutes: 15, success: true, itemId: 'sock', tagId: 'deleted' },
      ],
    }),
  );
  await render(
    <StoreProvider>
      <LogScreen />
    </StoreProvider>,
  );
  expect(await screen.findByText('Untagged')).toBeTruthy();
  expect(screen.getAllByText('Work').length).toBeGreaterThan(0);
  expect(screen.getByText('Quarterly earnings report')).toBeTruthy();
});
