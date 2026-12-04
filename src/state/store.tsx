// The app's memory: bottle caps, stash, decorations, sessions and settings.
// Saved automatically on the phone with AsyncStorage.

import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import { BUDDIES, DEFAULT_BUDDY_ID, findBuddy } from '../data/buddies';
import { Slot, findGift } from '../data/catalog';
import { clampMonthlyGoal } from '../data/goals';
import { MAX_LETTERS } from '../data/letters';
import { MysteryResult, findMysteryBox } from '../data/mystery';
import { findQuest } from '../data/quests';
import { PAUSE_MIN_RANGE } from '../data/tuning';
import { ACHIEVEMENTS } from '../data/achievements';
import { canBuyNow, findAnyDecor } from './decor';
import {
  Counters,
  Letter,
  Lifetime,
  QuestSet,
  QuestState,
  checkAchievements,
  emptyCounters,
  emptyLifetime,
  goalStatus,
  isLegendary,
  lifetimeFromHistory,
  maybeWriteLetter,
  questViews,
  recordEvent,
  rollQuests,
  sessionCounters,
} from './progress';
import { setSfxEnabled } from '../sound/sfx';
import { findProp } from '../data/props';
import { ANCHORS, AnchorId } from '../props/types';
import { canPlace, isPro } from './pro';
import { isDevBuild } from './devFlag';
import { Entitlements, ProSource, isProSource, isStoreProSource } from './proSource';
import { cleanPaidItems } from '../billing/products';
import { FOUNDER_PACK_ID, isInvestorItem } from '../data/founderPack';
import { HatChoice, isHatChoice } from './investor';
import { PaletteId, isPaletteId } from '../theme';
import { AppIconId, isAppIconId } from './appIcon';
import { BlockerSettings, DEFAULT_BLOCKER, cleanBlocker } from '../blocker/rules';
import { FounderState, canClaim, cleanFounder, emptyFounder, founderProgramOn } from './founder';
import { isFounderItem, ledgerDay } from '../data/founders';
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
  leftAt?: number | null; // when the user left the app (saved, so a killed app still knows)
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
  // ---- Phase 3a: looks ----
  palette: PaletteId; // Pro; shown only while Pro (kept when Pro ends)
  bgUri: string | null; // Pro custom background (a copy in the app's document folder); null = the park
  ongoingNotif: boolean; // quiet "wakes up at 14:35" notification while focusing
  // ---- Phase 3b: app icon ----
  appIcon: AppIconId; // Pro; the launcher shows it only while Pro (kept when Pro ends)
  appIconNoticeSeen: boolean; // the "your shortcut may move" note was shown once
  // ---- Phase 3b: app blocker (Free) ----
  blocker: BlockerSettings; // locked while focusing
  hat: HatChoice; // Sir Reginald's Wardrobe: 'classic' or a Founder Pack hat (shown only while the pack is owned)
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
  // ---- Chunk C: reasons to come back ----
  quests: QuestState; // today's and this week's quests + their progress
  lifetime: Lifetime; // all-time numbers for achievements
  achievements: Record<string, number>; // achievement id -> when it was unlocked
  achievementInbox: string[]; // unlocked, caps not collected yet (shown in a pop-up)
  goal: { minutes: number | null; claimed: string[] }; // null = use the suggestion; claimed = month keys paid
  letters: Letter[]; // weekly cardboard letters, newest first
  letterWeek: string | null; // week key when we last checked for a letter
  letterPopup: string | null; // letter id to show as a pop-up
  firstOpenedAt: number | null; // first use (a brand-new user gets no letter the first week)
  ownedBuddies: string[];
  activeBuddy: string; // who sits on the bench
  // ---- Phase 2.6: interactive props ----
  placedProps: Partial<Record<AnchorId, string>>; // anchor -> prop id (Pro props stay here, hidden, if Pro ends)
  entitlements: Entitlements; // Pro: store purchase (monthly/yearly/trial/lifetime) or dev testing switch
  paidItems: string[]; // one-time purchases (Founder Pack...), from the store via src/billing/
  // ---- Founding Members (closed test) ----
  founder: FounderState; // member forever once enrolled by a flagged build
}

const STORAGE_KEY = 'hobodoro-state-v1'; // never change this, or everyone loses their data
const BACKUP_KEY = 'hobodoro-state-backup';
export const SCHEMA_VERSION = 10;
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
    palette: 'park',
    bgUri: null,
    ongoingNotif: true,
    appIcon: 'classic',
    appIconNoticeSeen: false,
    blocker: DEFAULT_BLOCKER,
    hat: 'classic',
  },
  active: null,
  cycle: 0,
  notifAsked: false,
  notif: null,
  tasks: [],
  tags: [],
  focusOn: { taskId: null, tagId: null },
  quests: { daily: null, weekly: null },
  lifetime: emptyLifetime(),
  achievements: {},
  achievementInbox: [],
  goal: { minutes: null, claimed: [] },
  letters: [],
  letterWeek: null,
  letterPopup: null,
  firstOpenedAt: null,
  ownedBuddies: [DEFAULT_BUDDY_ID],
  activeBuddy: DEFAULT_BUDDY_ID,
  placedProps: {},
  entitlements: { pro: false, source: null },
  paidItems: [],
  founder: emptyFounder(),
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

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Fills missing fields of a saved quest set (or null if it's garbage). */
function cleanQuestSet(q: unknown): QuestSet | null {
  if (!isObj(q) || !str(q.key)) return null;
  const c: Record<string, any> = isObj(q.c) ? q.c : {};
  const base = emptyCounters();
  const counters = { ...base } as Counters;
  (Object.keys(base) as (keyof Counters)[]).forEach((k) => {
    (counters as any)[k] = Array.isArray(base[k]) ? strList(c[k]) : num(c[k], 0);
  });
  return { key: q.key, ids: strList(q.ids), claimed: strList(q.claimed), c: counters };
}

/** Keeps only letters that have the fields the screen needs. */
function cleanLetters(v: unknown): Letter[] {
  if (!Array.isArray(v)) return [];
  return v.filter((l) => isObj(l) && str(l.id) && Array.isArray(l.lines)).slice(0, MAX_LETTERS) as Letter[];
}

/** Keeps only valid placements: known anchor, known prop allowed there, each prop once. Pro props are kept even if Pro is off. */
function cleanPlacedProps(v: unknown): Partial<Record<AnchorId, string>> {
  const out: Partial<Record<AnchorId, string>> = {};
  if (!isObj(v)) return out;
  const seen = new Set<string>();
  for (const anchor of ANCHORS) {
    const id = str(v[anchor]);
    const prop = id ? findProp(id) : undefined;
    if (!prop || !prop.anchors.includes(anchor) || seen.has(prop.id)) continue;
    seen.add(prop.id);
    out[anchor] = prop.id;
  }
  return out;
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
    sessions: Array.isArray(r.sessions) ? r.sessions.filter((x: unknown) => isObj(x) && typeof x.startedAt === 'number') : [],
    loaded: true,
  };

  // Version 1 -> 2: timers get pause / mode fields.
  s.active = isObj(r.active) && typeof r.active.startedAt === 'number' ? fillActive(r.active as NewTimer) : null;

  // Version 2 -> 3: tasks, tags and the Bench "Working on" choice.
  s.tasks = Array.isArray(r.tasks) ? (r.tasks.map(cleanTask).filter(Boolean) as Task[]) : [];
  s.tags = Array.isArray(r.tags) ? r.tags.filter((t: unknown) => isObj(t) && str(t.id) && typeof t.name === 'string') : [];
  const f = isObj(r.focusOn) ? r.focusOn : {};
  s.focusOn = { taskId: str(f.taskId), tagId: str(f.tagId) };

  // Version 3 -> 4: quests, achievements, monthly goal, letters, buddies.
  const q = isObj(r.quests) ? r.quests : {};
  s.quests = { daily: cleanQuestSet(q.daily), weekly: cleanQuestSet(q.weekly) };
  // Old saves: rebuild all-time numbers from history, so earned achievements unlock on first launch.
  if (isObj(r.lifetime)) {
    const saved = r.lifetime;
    const L = emptyLifetime();
    (Object.keys(L) as (keyof Lifetime)[]).forEach((k) => {
      if (k !== 'startHours') L[k] = num(saved[k], 0);
    });
    L.startHours = Array.isArray(saved.startHours) ? saved.startHours.filter((h: unknown) => typeof h === 'number') : [];
    s.lifetime = L;
  } else {
    s.lifetime = lifetimeFromHistory(s.sessions, s.tasks);
  }
  s.achievements = isObj(r.achievements) ? r.achievements : {};
  s.achievementInbox = strList(r.achievementInbox);
  const g = isObj(r.goal) ? r.goal : {};
  s.goal = { minutes: typeof g.minutes === 'number' ? clampMonthlyGoal(g.minutes) : null, claimed: strList(g.claimed) };
  s.letters = cleanLetters(r.letters);
  s.letterWeek = str(r.letterWeek);
  s.letterPopup = str(r.letterPopup);
  const oldest = s.sessions.reduce<number | null>((min, x) => (typeof x?.startedAt === 'number' && (min === null || x.startedAt < min) ? x.startedAt : min), null);
  s.firstOpenedAt = typeof r.firstOpenedAt === 'number' ? r.firstOpenedAt : oldest;
  const owned = strList(r.ownedBuddies);
  s.ownedBuddies = owned.includes(DEFAULT_BUDDY_ID) ? owned : [DEFAULT_BUDDY_ID, ...owned];
  // A buddy that no longer exists (or isn't owned) gives the bench back to Sir Reginald
  s.activeBuddy = str(r.activeBuddy) && findBuddy(r.activeBuddy) && s.ownedBuddies.includes(r.activeBuddy) ? r.activeBuddy : DEFAULT_BUDDY_ID;

  // Version 4 -> 5: interactive props and the Pro membership.
  s.placedProps = cleanPlacedProps(r.placedProps);
  const e = isObj(r.entitlements) ? r.entitlements : {};
  s.entitlements = e.pro === true ? { pro: true, source: isProSource(e.source) ? e.source : null } : { pro: false, source: null };
  // Version 9 -> 10: store purchases. The last store answer is kept (store + when), so Pro works offline.
  if (s.entitlements.pro && isStoreProSource(e.source)) {
    if (e.store === 'galaxy' || e.store === 'play') s.entitlements.store = e.store;
    if (typeof e.checkedAt === 'number' && Number.isFinite(e.checkedAt)) s.entitlements.checkedAt = e.checkedAt;
  }
  // Release builds only trust Pro from a real store purchase (monthly/yearly/trial/lifetime):
  // dev-made, source-less, or made-up sources are dropped.
  if (s.entitlements.pro && !isDevBuild() && !isStoreProSource(e.source)) s.entitlements = { pro: false, source: null };
  s.paidItems = cleanPaidItems(r.paidItems);

  // Version 5 -> 6: looks (palette, custom background) and the always-visible timer notification.
  const rs: Record<string, any> = isObj(r.settings) ? r.settings : {};
  s.settings.palette = isPaletteId(rs.palette) ? rs.palette : 'park';
  s.settings.bgUri = str(rs.bgUri);
  s.settings.ongoingNotif = typeof rs.ongoingNotif === 'boolean' ? rs.ongoingNotif : true;

  // Version 6 -> 7: app icon (unknown -> Classic).
  s.settings.appIcon = isAppIconId(rs.appIcon) ? rs.appIcon : 'classic';
  s.settings.appIconNoticeSeen = rs.appIconNoticeSeen === true;

  // Version 7 -> 8: app blocker (off, empty list, disclosure not accepted).
  s.settings.blocker = cleanBlocker(rs.blocker);
  s.settings.hat = isHatChoice(rs.hat) ? rs.hat : 'classic'; // Version 9 -> 10: Wardrobe (Founder Pack top hat)

  // Version 8 -> 9: Founding Members (not a member, nothing claimed). Status is never dropped once saved.
  s.founder = cleanFounder(r.founder);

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
  | { type: 'LEFT_APP'; at: number | null } // null = back in the app
  | { type: 'KEEP_GOING'; at: number; maxMs: number }
  | { type: 'FINISH_FOCUS'; success: boolean; itemId: string; caps: number; minutes?: number; at?: number }
  | { type: 'SET_NOTIF'; notif: State['notif'] }
  | { type: 'NOTIF_ASKED' }
  | { type: 'SELL'; itemId: string; count: number; at?: number }
  | { type: 'BUY'; decorId: string; at?: number }
  | { type: 'EQUIP'; slot: Slot; decorId: string | null }
  | { type: 'SETTINGS'; settings: Partial<Settings> }
  | { type: 'BG_MISSING' } // the saved background file is gone: back to the park (allowed even while focusing)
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
  | { type: 'SET_FOCUS_ON'; taskId: string | null; tagId: string | null }
  // Quests, achievements, goal, letters, buddies, mystery boxes
  | { type: 'TICK'; at: number } // app opened / every minute: new quests, weekly letter, achievements
  | { type: 'CLAIM_QUEST'; id: string; at: number }
  | { type: 'COLLECT_ACHIEVEMENTS' }
  | { type: 'SET_GOAL'; minutes: number }
  | { type: 'CLAIM_GOAL'; at: number }
  | { type: 'READ_LETTER'; id: string }
  | { type: 'BUY_BUDDY'; id: string; at: number }
  | { type: 'SET_BUDDY'; id: string }
  | { type: 'OPEN_MYSTERY'; boxId: string; result: MysteryResult; at: number; free?: boolean } // free = the founder ledger's crate
  // Founding Members
  | { type: 'FOUNDER_ENROLL'; at: number }
  | { type: 'FOUNDER_WELCOME_SEEN' }
  | { type: 'FOUNDER_CLAIM'; at: number }
  // Interactive props
  | { type: 'PLACE_PROP'; propId: string; anchor?: AnchorId; replace?: AnchorId }
  | { type: 'REMOVE_PROP'; anchor: AnchorId }
  | { type: 'SET_PRO'; on: boolean } // "Pro (testing)" switch: dev builds only
  // Store purchases (src/billing/): the store's latest answer. Only sent after a successful check.
  | { type: 'BILLING_SYNC'; pro: boolean; source: ProSource | null; store: 'galaxy' | 'play'; paidItems: string[]; at: number };

export type StoreAction = Action;

/** Applies `fn` to one task. */
const mapTask = (state: State, id: string, fn: (t: Task) => Task): State => ({
  ...state,
  tasks: state.tasks.map((t) => (t.id === id ? fn(t) : t)),
});

/** Adds a "something happened" change to today's and this week's quest progress. */
const track = (state: State, at: number, change: (c: Counters) => Counters): State => ({
  ...state,
  quests: recordEvent(state.quests, at, change),
});

/** Spending caps in the shop counts for the "spend caps" quest. */
const spend = (state: State, at: number, caps: number): State => track(state, at, (c) => ({ ...c, spent: c.spent + caps }));

/** Marking tasks done (+1) or undoing it (-1) counts for quests and achievements. */
function taskDoneDelta(state: State, at: number, delta: 1 | -1): State {
  const s = track(state, at, (c) => ({ ...c, tasksDone: Math.max(0, c.tasksDone + delta) }));
  return { ...s, lifetime: { ...s.lifetime, tasksDone: Math.max(0, s.lifetime.tasksDone + delta) } };
}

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
    case 'LEFT_APP': {
      const a = state.active;
      if (!a || (a.leftAt ?? null) === action.at) return state;
      return { ...state, active: { ...a, leftAt: action.at } };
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
      const at = action.at ?? Date.now();
      const extra = a.keepGoing ? Math.max(0, session.minutes - a.minutes) : 0;
      const L = state.lifetime;
      const hour = new Date(a.startedAt).getHours();
      let next: State = {
        ...state,
        active: null,
        cycle: action.success ? state.cycle + 1 : 0, // failing resets the long-break cycle
        caps: state.caps + action.caps,
        stash: { ...state.stash, [action.itemId]: (state.stash[action.itemId] ?? 0) + 1 },
        sessions: [session, ...state.sessions].slice(0, MAX_SESSIONS),
        lifetime: action.success
          ? {
              ...L,
              sessions: L.sessions + 1,
              focusMin: L.focusMin + session.minutes,
              legendary: L.legendary + (isLegendary(action.itemId) ? 1 : 0),
              bestOvertime: Math.max(L.bestOvertime, extra),
              startHours: L.startHours.includes(hour) ? L.startHours : [...L.startHours, hour],
            }
          : L,
      };
      next = track(next, at, (c) =>
        sessionCounters(c, { success: action.success, minutes: session.minutes, extra, paused: a.pauses > 0, tagId: a.tagId, at }),
      );
      return checkAchievements(next, at);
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
      return track({ ...state, stash, caps: state.caps + gift.value * n }, action.at ?? Date.now(), (c) => ({ ...c, sold: c.sold + n }));
    }
    case 'BUY': {
      const at = action.at ?? Date.now();
      const d = findAnyDecor(action.decorId);
      if (!d || isFounderItem(d.id) || isInvestorItem(d.id) || state.owned.includes(d.id) || state.caps < d.price) return state; // founder items are never sold
      if (!canBuyNow(d, at)) return state; // seasonal item, out of season ("Sold out for the season")
      const next = {
        ...state,
        caps: state.caps - d.price,
        owned: [...state.owned, d.id],
        equipped: { ...state.equipped, [d.slot]: d.id },
      };
      return checkAchievements(d.price > 0 ? spend(next, at, d.price) : next, at);
    }
    case 'EQUIP': {
      // Founder Pack decor: only while the pack is owned (it is never in state.owned)
      if (action.decorId && isInvestorItem(action.decorId) && !state.paidItems.includes(FOUNDER_PACK_ID)) return state;
      const equipped = { ...state.equipped };
      if (action.decorId) equipped[action.slot] = action.decorId;
      else delete equipped[action.slot];
      return { ...state, equipped };
    }
    case 'SETTINGS': {
      const changes = { ...action.settings };
      // The look can't change while focusing (palette and background stay put)
      if (state.active?.kind === 'focus') {
        delete changes.palette;
        delete changes.bgUri;
        delete changes.appIcon;
        delete changes.blocker; // no switching the blocker off (or editing the list) mid-session
      }
      if (changes.blocker !== undefined) changes.blocker = cleanBlocker(changes.blocker);
      if (changes.palette !== undefined && !isPaletteId(changes.palette)) delete changes.palette;
      // App icon: known ids only; the Pro icons need Pro (free users keep any saved Pro choice)
      if (changes.appIcon !== undefined && (!isAppIconId(changes.appIcon) || !isPro(state))) delete changes.appIcon;
      return { ...state, settings: { ...state.settings, ...changes } };
    }
    case 'BG_MISSING':
      if (state.settings.bgUri === null) return state;
      return { ...state, settings: { ...state.settings, bgUri: null } };
    case 'RENAME':
      return { ...state, hoboName: action.name };
    case 'RESET':
      // Real purchases are paid for: they survive a reset (the dev testing switch doesn't).
      return {
        ...initialState,
        loaded: true,
        entitlements: isStoreProSource(state.entitlements.source) ? state.entitlements : initialState.entitlements,
        paidItems: state.paidItems,
      };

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
        return taskDoneDelta({
          ...state,
          tasks: state.tasks
            .filter((t) => !(removeCopy && t.id === copy.id))
            .map((t) => (t.id === task.id ? { ...t, done: false, doneAt: null, nextId: removeCopy ? undefined : t.nextId } : t)),
        }, action.at, -1);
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
      const done = taskDoneDelta({ ...state, focusOn, tasks: nextTask ? [nextTask, ...tasks] : tasks }, action.at, 1);
      return checkAchievements(done, action.at);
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

    // ---- Quests, achievements, goal, letters ----
    case 'TICK': {
      // Runs on app open and every minute. Each step returns the same object if nothing changed.
      const quests = rollQuests(state.quests, action.at);
      let next = quests === state.quests ? state : { ...state, quests };
      next = maybeWriteLetter(next, action.at);
      next = checkAchievements(next, action.at); // also unlocks old achievements after an update
      return next;
    }
    case 'CLAIM_QUEST': {
      const quests = rollQuests(state.quests, action.at); // a quest from yesterday is gone
      const which = quests.daily?.ids.includes(action.id) ? 'daily' : quests.weekly?.ids.includes(action.id) ? 'weekly' : null;
      const set = which ? quests[which] : null;
      const view = questViews(set).find((v) => v.quest.id === action.id);
      if (!which || !set || !view || !view.done || view.claimed) return quests === state.quests ? state : { ...state, quests };
      return {
        ...state,
        caps: state.caps + (findQuest(action.id)?.reward ?? 0),
        quests: { ...quests, [which]: { ...set, claimed: [...set.claimed, action.id] } },
      };
    }
    case 'COLLECT_ACHIEVEMENTS': {
      if (state.achievementInbox.length === 0) return state;
      const ids = [...new Set(state.achievementInbox)];
      const caps = ids.reduce((sum, id) => sum + (ACHIEVEMENTS.find((a) => a.id === id)?.reward ?? 0), 0);
      return { ...state, caps: state.caps + caps, achievementInbox: [] };
    }
    case 'SET_GOAL':
      return { ...state, goal: { ...state.goal, minutes: clampMonthlyGoal(action.minutes) } };
    case 'CLAIM_GOAL': {
      const g = goalStatus(state, action.at);
      if (!g.reached || g.claimed) return state; // paid once per month, even if the goal changes
      return { ...state, caps: state.caps + g.reward, goal: { ...state.goal, claimed: [...state.goal.claimed, g.month].slice(-24) } };
    }
    case 'READ_LETTER':
      return {
        ...state,
        letters: state.letters.map((l) => (l.id === action.id ? { ...l, read: true } : l)),
        letterPopup: state.letterPopup === action.id ? null : state.letterPopup,
      };

    // ---- Buddies ----
    case 'BUY_BUDDY': {
      const b = BUDDIES.find((x) => x.id === action.id);
      if (!b || state.ownedBuddies.includes(b.id) || state.caps < b.price) return state;
      const focusing = state.active?.kind === 'focus';
      const next: State = {
        ...state,
        caps: state.caps - b.price,
        ownedBuddies: [...state.ownedBuddies, b.id],
        activeBuddy: focusing ? state.activeBuddy : b.id, // the new buddy takes the bench (not mid-session)
      };
      return checkAchievements(spend(next, action.at, b.price), action.at);
    }
    case 'SET_BUDDY':
      if (state.active?.kind === 'focus') return state; // no switching while focusing
      if (!state.ownedBuddies.includes(action.id) || !findBuddy(action.id)) return state;
      return { ...state, activeBuddy: action.id };

    // ---- Mystery boxes ----
    case 'OPEN_MYSTERY': {
      // The roll happens outside (random); here we check the price and apply the result.
      const box = findMysteryBox(action.boxId);
      if (!box) return state;
      // A free box (founder ledger crate) must be waiting; it costs nothing and counts as no spending.
      const free = action.free === true;
      if (free ? state.founder.freeBox !== box.id : state.caps < box.price) return state;
      const price = free ? 0 : box.price;
      const r = action.result;
      let next: State = { ...state, caps: state.caps - price, ...(free ? { founder: { ...state.founder, freeBox: null } } : {}) };
      let legendary = 0;
      if (r.kind === 'gift') {
        if (!findGift(r.giftId)) return state;
        next.stash = { ...next.stash, [r.giftId]: (next.stash[r.giftId] ?? 0) + 1 };
        legendary = isLegendary(r.giftId) ? 1 : 0;
      } else if (r.kind === 'decor') {
        const d = findAnyDecor(r.decorId);
        // Already owned (e.g. the roll used an old list): no charge, nothing happens
        if (!d || isFounderItem(d.id) || isInvestorItem(d.id) || state.owned.includes(d.id)) return state;
        next.owned = [...next.owned, d.id];
        next.equipped = { ...next.equipped, [d.slot]: d.id };
      } else {
        next.caps += Math.max(0, r.caps); // whole pool owned: money back instead
      }
      next.lifetime = { ...next.lifetime, mystery: next.lifetime.mystery + 1, legendary: next.lifetime.legendary + legendary };
      next = track(next, action.at, (c) => ({ ...c, spent: c.spent + price, mystery: c.mystery + 1 }));
      return checkAchievements(next, action.at);
    }

    // ---- Founding Members ----
    case 'FOUNDER_ENROLL':
      // Only a flagged (closed test) build enrolls; once a member, always a member.
      if (state.founder.member || !founderProgramOn()) return state;
      return { ...state, founder: { ...state.founder, member: true, enrolledAt: action.at } };
    case 'FOUNDER_WELCOME_SEEN':
      if (!state.founder.member || state.founder.welcomeSeen) return state;
      return { ...state, founder: { ...state.founder, welcomeSeen: true } };
    case 'FOUNDER_CLAIM': {
      // One claim per local day, not a member / finished / clock wound back = no-op. Reward by claim count.
      const f = state.founder;
      if (state.active?.kind === 'focus') return state; // the Board does not meet during focus
      if (!canClaim(f, action.at)) return state;
      const day = ledgerDay(f.claims.length + 1);
      if (!day) return state;
      const next: State = {
        ...state,
        caps: state.caps + day.caps,
        founder: { ...f, claims: [...f.claims, dayKey(action.at)], ...(day.boxId ? { freeBox: day.boxId } : {}) },
      };
      if (day.decorId && !next.owned.includes(day.decorId)) next.owned = [...next.owned, day.decorId];
      if (day.buddyId && !next.ownedBuddies.includes(day.buddyId)) next.ownedBuddies = [...next.ownedBuddies, day.buddyId];
      // The prop needs no list: owning it comes from the claim count (ownsFounderItem)
      return next;
    }

    // ---- Interactive props ----
    case 'PLACE_PROP': {
      const prop = findProp(action.propId);
      const anchor = prop ? canPlace(state, prop, action.replace, action.anchor) : null; // same rules as the Shop
      if (!anchor) return state;
      const placed = { ...state.placedProps };
      if (action.replace) delete placed[action.replace];
      placed[anchor] = action.propId;
      return { ...state, placedProps: placed };
    }
    case 'REMOVE_PROP': {
      if (state.active?.kind === 'focus' || !state.placedProps[action.anchor]) return state;
      const placed = { ...state.placedProps };
      delete placed[action.anchor];
      return { ...state, placedProps: placed };
    }
    case 'SET_PRO':
      if (isPro(state) === action.on) return state;
      if (action.on && !isDevBuild()) return state; // testing toggle: dev builds only
      // Placements are untouched: Pro props just hide / come back
      return { ...state, entitlements: action.on ? { pro: true, source: 'dev' } : { pro: false, source: null } };
    case 'BILLING_SYNC': {
      const paidItems = cleanPaidItems(action.paidItems);
      const samePaid = paidItems.length === state.paidItems.length && paidItems.every((id, i) => id === state.paidItems[i]);
      let entitlements: Entitlements;
      if (action.pro && isStoreProSource(action.source)) {
        entitlements = { pro: true, source: action.source, store: action.store, checkedAt: action.at };
      } else if (state.entitlements.source === 'dev' && isDevBuild()) {
        entitlements = state.entitlements; // dev "Pro (testing)" stays on until switched off
      } else {
        entitlements = { pro: false, source: null }; // ended, refunded or never bought: Pro items rest, nothing deleted
      }
      const e = state.entitlements;
      const sameEnt = e.pro === entitlements.pro && e.source === entitlements.source && e.store === entitlements.store;
      // Only the check time changed: skip the save unless the last one is over an hour old
      if (samePaid && sameEnt && (!entitlements.pro || entitlements === e || (e.checkedAt ?? 0) > action.at - 3600_000)) return state;
      // Founder Pack gone (refund): its decor leaves the scene. The hat choice is kept but no longer shown.
      let equipped = state.equipped;
      if (!paidItems.includes(FOUNDER_PACK_ID) && Object.values(equipped).some((id) => id && isInvestorItem(id))) {
        equipped = Object.fromEntries(Object.entries(equipped).filter(([, id]) => !id || !isInvestorItem(id))) as State['equipped'];
      }
      return { ...state, entitlements, paidItems: samePaid ? state.paidItems : paidItems, equipped };
    }
  }
}

/**
 * Read-only copy of the saved state, for code that runs without the app on screen
 * (the home screen widget's background task). Never writes. No save / broken save -> defaults.
 */
export async function readSavedState(): Promise<State> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return migrate(raw ? JSON.parse(raw) : {});
  } catch {
    return migrate({});
  }
}

const Ctx = createContext<{ state: State; dispatch: React.Dispatch<Action> } | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load once on startup. Saving stays OFF until a read really worked:
  // if the phone can't read the save, we must never overwrite it with a fresh one.
  const canSave = useRef(false);
  useEffect(() => {
    let alive = true;
    const read = () => AsyncStorage.getItem(STORAGE_KEY);
    read()
      .catch(() => read()) // storage hiccup: try once more
      .then(
        async (raw) => {
          if (!alive) return;
          canSave.current = true;
          if (!raw) return dispatch({ type: 'LOAD', state: {} });
          try {
            dispatch({ type: 'LOAD', state: JSON.parse(raw) });
          } catch {
            // Broken save: keep a copy so nothing is lost for good, then start fresh.
            await AsyncStorage.setItem(BACKUP_KEY, raw).catch(() => {});
            dispatch({ type: 'LOAD', state: {} });
          }
        },
        () => {
          // Still can't read: run on defaults in memory, but saving stays blocked (the real save is untouched).
          if (alive) dispatch({ type: 'LOAD', state: {} });
        },
      );
    return () => {
      alive = false;
    };
  }, []);

  // Save (debounced) whenever something changes. Leaving the app saves right away,
  // so Android killing the app in the background can't lose when you left.
  const savedLeftAt = useRef<number | null>(null);
  useEffect(() => {
    if (!state.loaded || !canSave.current) return;
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    const leftAt = state.active?.leftAt ?? null;
    const urgent = leftAt !== null && leftAt !== savedLeftAt.current;
    savedLeftAt.current = leftAt;
    saveTimeout.current = setTimeout(
      () => {
        const { loaded, ...toSave } = state;
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(toSave)).catch(() => {});
      },
      urgent ? 0 : 300,
    );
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
