// One-time achievements ("Honorary Titles"). Pure data, no side effects.

export type AchievementKind =
  | 'sessions_total' // successful sessions ever >= threshold
  | 'focus_minutes_total' // successful focus minutes ever >= threshold
  | 'streak_days' // consecutive local days with >= 1 successful session >= threshold
  | 'legendary_found' // legendary gifts ever received >= threshold
  | 'slot_complete' // slots where every (non-seasonal) catalog decor is owned >= threshold
  | 'buddies_owned' // owned buddies, Sir Reginald included, >= threshold
  | 'mystery_opened' // mystery boxes opened ever >= threshold
  | 'tasks_done_total' // tasks marked done ever >= threshold
  | 'keep_going_extra' // one session with >= threshold overtime minutes
  | 'session_before_hour' // a successful session that STARTED before this local hour
  | 'session_after_hour'; // a successful session that STARTED at or after this local hour

export interface Achievement {
  id: string;
  title: string;
  description: string; // also used as the hint while locked
  emoji: string;
  kind: AchievementKind;
  threshold: number;
  reward: number; // bottle caps, paid once
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_session', title: 'Bench Apprentice', emoji: '🪑', kind: 'sessions_total', threshold: 1, reward: 10, description: 'Finish your first focus session.' },
  { id: 'sessions_10', title: 'Baron of the Bench', emoji: '🎩', kind: 'sessions_total', threshold: 10, reward: 30, description: 'Finish 10 focus sessions.' },
  { id: 'sessions_100', title: 'Viscount of Focus', emoji: '🧐', kind: 'sessions_total', threshold: 100, reward: 150, description: 'Finish 100 focus sessions.' },
  { id: 'sessions_500', title: 'Duke of the Park', emoji: '👑', kind: 'sessions_total', threshold: 500, reward: 500, description: 'Finish 500 focus sessions.' },
  { id: 'hours_10', title: 'Part-Time Tycoon', emoji: '⏳', kind: 'focus_minutes_total', threshold: 600, reward: 50, description: 'Focus for 10 hours in total.' },
  { id: 'hours_100', title: 'Captain of Industry', emoji: '🏭', kind: 'focus_minutes_total', threshold: 6000, reward: 300, description: 'Focus for 100 hours in total.' },
  { id: 'hours_1000', title: 'Emperor of Effort', emoji: '🏛️', kind: 'focus_minutes_total', threshold: 60000, reward: 1000, description: 'Focus for 1000 hours in total.' },
  { id: 'streak_7', title: 'Creature of Habit', emoji: '📅', kind: 'streak_days', threshold: 7, reward: 70, description: 'Focus at least once a day for 7 days in a row.' },
  { id: 'streak_30', title: 'Pillar of the Community', emoji: '🗿', kind: 'streak_days', threshold: 30, reward: 300, description: 'Focus at least once a day for 30 days in a row.' },
  { id: 'legendary_first', title: 'Connoisseur of Fine Junk', emoji: '💎', kind: 'legendary_found', threshold: 1, reward: 50, description: 'Find a legendary item.' },
  { id: 'slot_complete', title: 'Interior Decorator', emoji: '🛋️', kind: 'slot_complete', threshold: 1, reward: 100, description: 'Own every decoration for one spot.' },
  { id: 'buddy_first', title: 'Founder of a Club', emoji: '🤝', kind: 'buddies_owned', threshold: 2, reward: 50, description: 'Recruit your first hobo buddy.' },
  { id: 'mystery_first', title: 'Venture Capitalist', emoji: '🎁', kind: 'mystery_opened', threshold: 1, reward: 20, description: 'Open a mystery box.' },
  { id: 'tasks_100', title: 'Lord High Delegator', emoji: '📜', kind: 'tasks_done_total', threshold: 100, reward: 150, description: 'Complete 100 tasks.' },
  { id: 'overtime_60', title: 'Duke of Overtime', emoji: '🕰️', kind: 'keep_going_extra', threshold: 60, reward: 60, description: 'Keep going for 60 extra minutes in one session.' },
  { id: 'early_bird', title: 'Early Bird Executive', emoji: '🌅', kind: 'session_before_hour', threshold: 7, reward: 25, description: 'Start a session before 7:00 and finish it.' },
  { id: 'night_owl', title: 'Night Shift Magnate', emoji: '🦉', kind: 'session_after_hour', threshold: 23, reward: 25, description: 'Start a session after 23:00 and finish it.' },
];

export const findAchievement = (id: string) => ACHIEVEMENTS.find((a) => a.id === id);
