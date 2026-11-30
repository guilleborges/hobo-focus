// The app's memory: bottle caps, stash, decorations, sessions and settings.
// Saved automatically on the phone with AsyncStorage.

import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import { Slot, findDecor, findGift } from '../data/catalog';

export interface Session {
  id: string;
  startedAt: number;
  minutes: number;
  success: boolean;
  itemId: string;
}

export interface ActiveTimer {
  kind: 'focus' | 'break';
  startedAt: number;
  endsAt: number;
  minutes: number;
}

export interface Settings {
  focusMin: number;
  breakMin: number;
  strict: boolean; // leaving the app during focus = fail
}

export interface State {
  loaded: boolean;
  hoboName: string;
  caps: number;
  stash: Record<string, number>;
  owned: string[];
  equipped: Partial<Record<Slot, string>>;
  sessions: Session[];
  settings: Settings;
  active: ActiveTimer | null;
}

const STORAGE_KEY = 'hobodoro-state-v1';

export const initialState: State = {
  loaded: false,
  hoboName: 'Sir Reginald',
  caps: 20,
  stash: {},
  owned: ['bench'],
  equipped: { seat: 'bench' },
  sessions: [],
  settings: { focusMin: 25, breakMin: 5, strict: true },
  active: null,
};

type Action =
  | { type: 'LOAD'; state: Partial<State> }
  | { type: 'START'; timer: ActiveTimer }
  | { type: 'CANCEL_BREAK' }
  | { type: 'FINISH_FOCUS'; success: boolean; itemId: string; caps: number }
  | { type: 'SELL'; itemId: string; count: number }
  | { type: 'BUY'; decorId: string }
  | { type: 'EQUIP'; slot: Slot; decorId: string | null }
  | { type: 'SETTINGS'; settings: Partial<Settings> }
  | { type: 'RENAME'; name: string }
  | { type: 'RESET' };

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'LOAD':
      return { ...state, ...action.state, loaded: true };
    case 'START':
      return { ...state, active: action.timer };
    case 'CANCEL_BREAK':
      return { ...state, active: null };
    case 'FINISH_FOCUS': {
      const a = state.active;
      if (!a || a.kind !== 'focus') return state;
      const session: Session = {
        id: String(a.startedAt),
        startedAt: a.startedAt,
        minutes: action.success ? a.minutes : Math.floor((Date.now() - a.startedAt) / 60000),
        success: action.success,
        itemId: action.itemId,
      };
      return {
        ...state,
        active: null,
        caps: state.caps + action.caps,
        stash: { ...state.stash, [action.itemId]: (state.stash[action.itemId] ?? 0) + 1 },
        sessions: [session, ...state.sessions].slice(0, 500),
      };
    }
    case 'SELL': {
      const have = state.stash[action.itemId] ?? 0;
      const gift = findGift(action.itemId);
      const n = Math.min(have, action.count);
      if (!gift || n <= 0) return state;
      const stash = { ...state.stash, [action.itemId]: have - n };
      if (stash[action.itemId] === 0) delete stash[action.itemId];
      return { ...state, stash, caps: state.caps + gift.value * n };
    }
    case 'BUY': {
      const d = findDecor(action.decorId);
      if (!d || state.owned.includes(d.id) || state.caps < d.price) return state;
      return {
        ...state,
        caps: state.caps - d.price,
        owned: [...state.owned, d.id],
        equipped: { ...state.equipped, [d.slot]: d.id },
      };
    }
    case 'EQUIP': {
      const equipped = { ...state.equipped };
      if (action.decorId) equipped[action.slot] = action.decorId;
      else delete equipped[action.slot];
      return { ...state, equipped };
    }
    case 'SETTINGS':
      return { ...state, settings: { ...state.settings, ...action.settings } };
    case 'RENAME':
      return { ...state, hoboName: action.name };
    case 'RESET':
      return { ...initialState, loaded: true };
  }
}

const Ctx = createContext<{ state: State; dispatch: React.Dispatch<Action> } | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load once on startup
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => dispatch({ type: 'LOAD', state: raw ? JSON.parse(raw) : {} }))
      .catch(() => dispatch({ type: 'LOAD', state: {} }));
  }, []);

  // Save (debounced) whenever something changes
  useEffect(() => {
    if (!state.loaded) return;
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(() => {
      const { loaded, ...toSave } = state;
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(toSave)).catch(() => {});
    }, 300);
  }, [state]);

  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
