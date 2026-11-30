// Small pure helpers for Tasks: dates as "YYYY-MM-DD" (phone's local time),
// list sections and repeating tasks. No React here, so it's easy to test.

export type Repeat = 'none' | 'daily' | 'weekly';

export interface Tag {
  id: string;
  name: string;
  color: string;
}

export interface SubTask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string; // 1-100 characters
  tagId: string | null;
  due: string | null; // "YYYY-MM-DD" or null (no date)
  subtasks: SubTask[];
  repeat: Repeat;
  done: boolean;
  doneAt: number | null;
  createdAt: number;
  nextId?: string; // repeating task: id of the copy created when it was marked done
}

export const TASK_TITLE_MAX = 100;

/** A short random id, good enough for things saved on one phone. */
export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local date of a timestamp as "YYYY-MM-DD". */
export function dayKey(t: number | Date): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD" -> local midnight Date. */
export function keyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Moves a day key by n days (works across months, years and clock changes). */
export function addDays(key: string, n: number): string {
  const d = keyToDate(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export type SectionId = 'overdue' | 'today' | 'upcoming' | 'nodate' | 'done';

/** Which list section a task belongs in. */
export function sectionOf(task: Task, today: string): SectionId {
  if (task.done) return 'done';
  if (!task.due) return 'nodate';
  if (task.due < today) return 'overdue';
  if (task.due === today) return 'today';
  return 'upcoming';
}

/**
 * Next due date for a repeating task: one step (1 or 7 days) after its due date
 * (or after today if it had none), and always after today.
 */
export function nextDue(task: Task, today: string): string | null {
  if (task.repeat === 'none') return null;
  const step = task.repeat === 'daily' ? 1 : 7;
  let next = addDays(task.due ?? today, step);
  while (next <= today) next = addDays(next, step);
  return next;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Friendly due label: "Today", "Tomorrow", "Yesterday", or "Mon 3 Dec". */
export function dueLabel(due: string, today: string): string {
  if (due === today) return 'Today';
  if (due === addDays(today, 1)) return 'Tomorrow';
  if (due === addDays(today, -1)) return 'Yesterday';
  const d = keyToDate(due);
  const year = due.slice(0, 4) !== today.slice(0, 4) ? ` ${d.getFullYear()}` : '';
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}${year}`;
}
