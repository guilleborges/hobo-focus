import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';
import LetterModal from '../src/components/LetterModal';
import { BUDDIES } from '../src/data/buddies';
import { findQuest } from '../src/data/quests';
import BuddiesScreen from '../src/screens/BuddiesScreen';
import QuestsScreen from '../src/screens/QuestsScreen';
import ShopScreen from '../src/screens/ShopScreen';
import { Letter, rollQuests } from '../src/state/progress';
import { StoreProvider } from '../src/state/store';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn() } }));
jest.mock('../src/sound/sfx', () => ({ playSfx: jest.fn(), setSfxEnabled: jest.fn() }));

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.restoreAllMocks();
});

const seed = (data: object) => AsyncStorage.setItem('hobodoro-state-v1', JSON.stringify(data));
const withStore = (el: React.ReactElement) => render(<StoreProvider>{el}</StoreProvider>);

it('Business Plan screen shows 3 daily quests', async () => {
  const quests = rollQuests({ daily: null, weekly: null }, Date.now());
  await seed({ quests });
  await withStore(<QuestsScreen />);
  expect(await screen.findByText("Today's Business Plan")).toBeTruthy();
  for (const id of quests.daily!.ids) expect(screen.getByText(findQuest(id)!.title)).toBeTruthy();
  for (const id of quests.weekly!.ids) expect(screen.getByText(findQuest(id)!.title)).toBeTruthy();
  expect(quests.daily!.ids).toHaveLength(3);
});

it('Buddies screen lists every buddy, with the custom name for Sir Reginald', async () => {
  await seed({ hoboName: 'Lord Bob', caps: 0 });
  await withStore(<BuddiesScreen />);
  expect(await screen.findByText('Lord Bob')).toBeTruthy();
  for (const b of BUDDIES.filter((x) => x.id !== 'reginald')) expect(screen.getByText(b.name)).toBeTruthy();
  expect(screen.getByText('On the bench')).toBeTruthy();
  expect(screen.getByText('600 🧢')).toBeTruthy();
});

it('letter modal renders the letter and closes', async () => {
  const letter: Letter = {
    id: '2026-W48',
    weekTitle: '23 Nov - 29 Nov 2026',
    createdAt: 0,
    buddyId: 'reginald',
    signature: 'Sir Reginald',
    read: false,
    greeting: 'My dear associate,',
    lines: ['Last week you focused for 100 minutes across 4 sessions.'],
    ps: 'P.S. Kevin sends his regards.',
    signOff: 'Yours in commerce,',
  };
  const onClose = jest.fn();
  await render(<LetterModal letter={letter} onClose={onClose} />);
  expect(screen.getByText('My dear associate,')).toBeTruthy();
  expect(screen.getByText(/100 minutes across 4 sessions/)).toBeTruthy();
  expect(screen.getByText('Yours in commerce,')).toBeTruthy();
  expect(screen.getByText('Sir Reginald')).toBeTruthy();
  await fireEvent.press(screen.getByText('Fold it up'));
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('letter modal renders nothing without a letter', async () => {
  await render(<LetterModal letter={null} onClose={() => {}} />);
  expect(screen.queryByText('Fold it up')).toBeNull();
});

it('double-tapping a mystery box only asks once (no double buy)', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await seed({ caps: 500 });
  await withStore(<ShopScreen />);
  const box = await screen.findByText('Dumpster Surprise');
  await fireEvent.press(box);
  await fireEvent.press(box);
  expect(alert).toHaveBeenCalledTimes(1);
});
