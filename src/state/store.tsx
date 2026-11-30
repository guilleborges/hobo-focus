// The app's memory: bottle caps, stash, decorations, sessions and settings.
// Saved automatically on the phone with AsyncStorage.

import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import { Slot, findDecor, findGift } from '../data/catalog';
import { PAUSE_MIN_RANGE } from '../data/tuning';
import { setSfxEnabled } from '../sound/sfx';
import { SubTask, Tag, Task, TASK_TITLE_MAX, dayKey, addDays, nextDue } from '../tasks/logic';

export type { SubTask, Tag, Task } from '../tasks/logic';

export interface Session {
  id: string;
  startedAt: number;
  minutes: number;
  success: boolean;
  itemId: string;
  taskId?: string; // what the user was working on (optional)
  tagId?: string;
}

export interface ActiveTimer {
  kind: 'focus' | 'break';
  mode: 'countdown' | 'countup'; // "keep going" also counts up
  startedAt: number;
  endsAt: number; // when it ends (countdown) or auto-finishes (count-up). Moves later after a pause.
  minutes: number; // planned minutes (0 for count-up)
  // Elapsed time = baseMs + ((pausedAt ?? now) - runFrom)
  runFrom: number;
  baseMs: number;
  pausedAt: number | null;
  pauses: number; // how many times this session was paused
  timeUp: boolean; // countdown hit zero, waiting for "Collect" or "Keep going"
  keepGoing: boolean; // overtime after a finished countdown
  long: boolean; // long break
  taskId?: string; // "Working on" picked on the Bench when this focus started
  tagId?: string;
}

/** What you pass to START. Missing fields get safe defaults. */
export type NewTimer = Pick<ActiveTimer, 'kind' | 'startedAt' | 'endsAt' | 'minutes'> & Partial<ActiveTimer>;

export interface Settings {
  focusMin: number;
  breakMin: number;
  strict: boolean; // leaving the app during focus = fail
  timerMode: 'countdown' | 'countup';
  maxPauseMin: number;
  longBreakMin: number;
  sessionsBeforeLongBreak: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  notifications: boolean;
  sfx: boolean; // no toggle yet (Phase 2.5)
}

export interface State {
  loaded: boolean;
  schemaVersion: number;
  hoboName: string;
  caps: number;
  stash: Record<string, number>;
  owned: string[];
  equipped: Partial<Record<Slot, string>>;
  sessions: Session[];
  settings: Settings;
  active: ActiveTimer | null;
  cycle: number; // successful focus sessions in a row (for long breaks)
  notifAsked: boolean; // we already explained + asked for notification permission
  notif: { id: string; key: string } | null; // the notification scheduled right now
  tasks: Task[];
  tags: Tag[];
  focusOn: { taskId: string | null; tagId: string | null }; // Bench "Working on" choice
}

const STORAGE_KEY = 'hobodoro-state-v1'; // never change this, or everyone loses their data
const BACKUP_KEY = 'hobodoro-state-backup';
export const SCHEMA_VERSION = 3;
export const MAX_SESSIONS = 5000;

export const initialState: State = {
  loaded: false,
  schemaVersion: SCHEMA_VERSION,
  hoboName: 'Sir Reginald',
  caps: 20,
  stash: {},
  owned: ['bench'],
  equipped: { seat: 'bench' },
  sessions: [],
  settings: {
    focusMin: 25,
    breakMin: 5,
    strict: true,
    timerMode: 'countdown',
    maxPauseMin: PAUSE_MIN_RANGE.default,
    longBreakMin: 15,
    sessionsBeforeLongBreak: 4,
    autoStartBreaks: false,
    autoStartFocus: false,
    notifications: true,
    sfx: true,
  },
  active: null,
  cycle: 0,
  notifAsked: false,
  notif: null,
  tasks: [],
  tags: [],
  focusOn: { taskId: null, tagId: null },
};

/** Fills in missing timer fields (Phase 1 timers had only kind/startedAt/endsAt/minutes). */
export function fillActive(t: NewTimer): ActiveTimer {
  return {
    mode: 'countdown',
    runFrom: t.startedAt,
    baseMs: 0,
    pausedAt: null,
    pauses: 0,
    timeUp: false,
    keepGoing: false,
    long: false,
    ...t,
  };
}

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

/** Fills missing fields of a saved task (or returns null if it's garbage). */
function cleanTask(t: unknown): Task | null {
  if (!isObj(t) || !str(t.id) || typeof t.title !== 'string') return null;
  return {
    id: t.id,
    title: t.title,
    tagId: str(t.tagId),
    due: str(t.due),
    subtasks: Array.isArray(t.subtasks) ? t.subtasks.filter((x: unknown) => isObj(x) && str(x.id)) : [],
    repeat: t.repeat === 'daily' || t.repeat === 'weekly' ? t.repeat : 'none',
    done: !!t.done,
    doneAt: typeof t.doneAt === 'number' ? t.doneAt : null,
    createdAt: typeof t.createdAt === 'number' ? t.createdAt : 0,
    ...(str(t.nextId) ? { nextId: t.nextId } : {}),
  };
}

/**
 * Turns whatever was saved on the phone (any old version, or garbage) into a full, valid State.
 * New fields get defaults; old values are kept. Add a new step here for each future version.
 */
export function migrate(raw: unknown): State {
  const r = isObj(raw) ? raw : {};
  const s: State = {
    ...initialState,
    ...r,
    settings: { ...initialState.settings, ...(isObj(r.settings) ? r.settings : {}) },
    stash: isObj(r.stash) ? r.stash : {},
    equipped: isObj(r.equipped) ? r.equipped : { ...initialState.equipped },
    owned: Array.isArray(r.owned) ? r.owned : [...initialState.owned],
    sessions: Array.isArray(r.sessions) ? r.sessions : [],
    loaded: true,
  };

  // Version 1 -> 2: timers get pause / mode fields.
  s.active = isObj(r.active) && typeof r.active.startedAt === 'number' ? fillActive(r.active as NewTimer) : null;

  // Version 2 -> 3: tasks, tags and the Bench "Working on" choice.
  s.tasks = Array.isArray(r.tasks) ? (r.tasks.map(cleanTask).filter(Boolean) as Task[]) : [];
  s.tags = Array.isArray(r.tags) ? r.tags.filter((t: unknown) => isObj(t) && str(t.id) && typeof t.name === 'string') : [];
  const f = isObj(r.focusOn) ? r.focusOn : {};
  s.focusOn = { taskId: str(f.taskId), tagId: str(f.tagId) };

  s.schemaVersion = SCHEMA_VERSION;
  return s;
}

type Action =
  | { type: 'LOAD'; state: unknown }
  | { type: 'START'; timer: NewTimer }
  | { type: 'CANCEL_BREAK' }
  | { type: 'PAUSE'; at: number }
  | { type: 'RESUME'; at: number }
  | { type: 'TIME_UP' }
  | { type: 'KEEP_GOING'; at: number; maxMs: number }
  | { type: 'FINISH_FOCUS'; success: boolean; itemId: string; caps: number; minutes?: number }
  | { type: 'SET_NOTIF'; notif: State['notif'] }
  | { type: 'NOTIF_ASKED' }
  | { type: 'SELL'; itemId: string; count: number }
  | { type: 'BUY'; decorId: string }
  | { type: 'EQUIP'; slot: Slot; decorId: string | null }
  | { type: 'SETTINGS'; settings: Partial<Settings> }
  | { type: 'RENAME'; name: string }
  | { type: 'RESET' }
  // Tasks and tags
  | { type: 'ADD_TASK'; task: Task }
  | { type: 'UPDATE_TASK'; id: string; changes: Partial<Omit<Task, 'id'>> }
  | { type: 'TOGGLE_TASK'; id: string; at: number } // done <-> not done
  | { type: 'DELETE_TASK'; id: string }
  | { type: 'POSTPONE_TASK'; id: string; at: number } // due date = tomorrow
  | { type: 'TOGGLE_SUBTASK'; taskId: string; subId: string }
  | { type: 'ADD_TAG'; tag: Tag }
  | { type: 'UPDATE_TAG'; id: string; name?: string; color?: string }
  | { type: 'DELETE_TAG'; id: string }
  | { type: 'SET_FOCUS_ON'; taskId: string | null; tagId: string | null };

export type StoreAction = Action;

/** Applies `fn` to one task. */
const mapTask = (state: State, id: string, fn: (t: Task) => Task): State => ({
  ...state,
  tasks: state.tasks.map((t) => (t.id === id ? fn(t) : t)),
});

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'LOAD':
      return migrate(action.state);
    case 'START':
      return { ...state, active: fillActive(action.timer) };
    case 'CANCEL_BREAK':
      return { ...state, active: null };
    case 'PAUSE': {
      const a = state.active;
      if (!a || a.pausedAt !== null || a.timeUp) return state;
      return { ...state, active: { ...a, pausedAt: action.at, pauses: a.pauses + (a.kind === 'focus' ? 1 : 0) } };
    }
    case 'RESUME': {
      const a = state.active;
      if (!a || a.pausedAt === null) return state;
      const pausedFor = Math.max(0, action.at - a.pausedAt);
      return { ...state, active: { ...a, pausedAt: null, runFrom: a.runFrom + pausedFor, endsAt: a.endsAt + pausedFor } };
    }
    case 'TIME_UP': {
      const a = state.active;
      if (!a || a.kind !== 'focus' || a.timeUp) return state;
      return { ...state, active: { ...a, timeUp: true } };
    }
    case 'KEEP_GOING': {
      // Switch to counting up from the planned minutes (25:00, 25:01...)
      const a = state.active;
      if (!a || !a.timeUp) return state;
      const baseMs = a.minutes * 60_000;
      return {
        ...state,
        active: { ...a, timeUp: false, keepGoing: true, mode: 'countup', baseMs, runFrom: action.at, endsAt: action.at + Math.max(0, action.maxMs - baseMs) },
      };
    }
    case 'FINISH_FOCUS': {
      const a = state.active;
      if (!a || a.kind !== 'focus') return state;
      const fallback = action.success ? a.minutes : Math.floor((Date.now() - a.startedAt) / 60000);
      const session: Session = {
        id: String(a.startedAt),
        startedAt: a.startedAt,
        minutes: Math.max(0, action.minutes ?? fallback),
        success: action.success,
        itemId: action.itemId,
        ...(a.taskId ? { taskId: a.taskId } : {}),
        ...(a.tagId ? { tagId: a.tagId } : {}),
      };
      return {
        ...state,
        active: null,
        cycle: action.success ? state.cycle + 1 : 0, // failing resets the long-break cycle
        caps: state.caps + action.caps,
        stash: { ...state.stash, [action.itemId]: (state.stash[action.itemId] ?? 0) + 1 },
        sessions: [session, ...state.sessions].slice(0, MAX_SESSIONS),
      };
    }
    case 'SET_NOTIF':
      if (state.notif?.id === action.notif?.id) return state;
      return { ...state, notif: action.notif };
    case 'NOTIF_ASKED':
      return { ...state, notifAsked: true };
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

    // ---- Tasks ----
    case 'ADD_TASK': {
      const title = action.task.title.trim().slice(0, TASK_TITLE_MAX);
      if (!title) return state; // empty title can't be saved
      return { ...state, tasks: [{ ...action.task, title }, ...state.tasks] };
    }
    case 'UPDATE_TASK': {
      const changes = { ...action.changes };
      if (changes.title !== undefined) {
        changes.title = changes.title.trim().slice(0, TASK_TITLE_MAX);
        if (!changes.title) return state;
      }
      return mapTask(state, action.id, (t) => ({ ...t, ...changes }));
    }
    case 'TOGGLE_TASK': {
      const task = state.tasks.find((t) => t.id === action.id);
      if (!task) return state;
      if (task.done) {
        // Undo: also remove the next copy of a repeating task, if it wasn't touched yet
        const copy = state.tasks.find((t) => t.id === task.nextId);
        const removeCopy = copy && !copy.done;
        return {
          ...state,
          tasks: state.tasks
            .filter((t) => !(removeCopy && t.id === copy.id))
            .map((t) => (t.id === task.id ? { ...t, done: false, doneAt: null, nextId: removeCopy ? undefined : t.nextId } : t)),
        };
      }
      // Mark done. A repeating task makes a fresh copy with the next due date.
      const today = dayKey(action.at);
      const next = nextDue(task, today);
      const nextTask: Task | null =
        next && !task.nextId
          ? {
              ...task,
              id: `${task.id}~${action.at}`,
              due: next,
              subtasks: task.subtasks.map((st) => ({ ...st, done: false })),
              done: false,
              doneAt: null,
              createdAt: action.at,
              nextId: undefined,
            }
          : null;
      const tasks = state.tasks.map((t) =>
        t.id === task.id ? { ...t, done: true, doneAt: action.at, nextId: nextTask ? nextTask.id : t.nextId } : t,
      );
      // The Bench stops pointing at a finished task (the tag stays)
      const focusOn = state.focusOn.taskId === task.id ? { ...state.focusOn, taskId: null } : state.focusOn;
      return { ...state, focusOn, tasks: nextTask ? [nextTask, ...tasks] : tasks };
    }
    case 'DELETE_TASK': {
      // Sessions keep their taskId; stats show them as "Deleted task".
      const focusOn = state.focusOn.taskId === action.id ? { ...state.focusOn, taskId: null } : state.focusOn;
      return { ...state, focusOn, tasks: state.tasks.filter((t) => t.id !== action.id) };
    }
    case 'POSTPONE_TASK':
      return mapTask(state, action.id, (t) => ({ ...t, due: addDays(dayKey(action.at), 1) }));
    case 'TOGGLE_SUBTASK':
      return mapTask(state, action.taskId, (t) => ({
        ...t,
        subtasks: t.subtasks.map((st: SubTask) => (st.id === action.subId ? { ...st, done: !st.done } : st)),
      }));

    // ---- Tags ----
    case 'ADD_TAG': {
      const name = action.tag.name.trim().slice(0, 24);
      if (!name) return state;
      return { ...state, tags: [...state.tags, { ...action.tag, name }] };
    }
    case 'UPDATE_TAG': {
      const name = action.name?.trim().slice(0, 24);
      return {
        ...state,
        tags: state.tags.map((t) =>
          t.id === action.id ? { ...t, ...(name ? { name } : {}), ...(action.color ? { color: action.color } : {}) } : t,
        ),
      };
    }
    case 'DELETE_TAG':
      // Tasks lose the tag; old sessions keep the id and show as "Untagged" in stats.
      return {
        ...state,
        tags: state.tags.filter((t) => t.id !== action.id),
        tasks: state.tasks.map((t) => (t.tagId === action.id ? { ...t, tagId: null } : t)),
        focusOn: state.focusOn.tagId === action.id ? { ...state.focusOn, tagId: null } : state.focusOn,
      };
    case 'SET_FOCUS_ON':
      if (state.active?.kind === 'focus') return state; // locked while focusing
      return { ...state, focusOn: { taskId: action.taskId, tagId: action.tagId } };
  }
}

const Ctx = createContext<{ state: State; dispatch: React.Dispatch<Action> } | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load once on startup
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(async (raw) => {
        if (!raw) return dispatch({ type: 'LOAD', state: {} });
        try {
          dispatch({ type: 'LOAD', state: JSON.parse(raw) });
        } catch {
          // Broken save: keep a copy so nothing is lost for good, then start fresh.
          await AsyncStorage.setItem(BACKUP_KEY, raw).catch(() => {});
          dispatch({ type: 'LOAD', state: {} });
        }
      })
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

  // Let the sound module know if sounds are on
  useEffect(() => setSfxEnabled(state.settings.sfx), [state.settings.sfx]);

  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
