import { State, initialState, migrate, reducer } from '../src/state/store';
import { Task, addDays, dayKey, dueLabel, nextDue, sectionOf } from '../src/tasks/logic';

const base: State = { ...initialState, loaded: true };
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

const mk = (over: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Buy monocle',
  tagId: null,
  due: null,
  subtasks: [],
  repeat: 'none',
  done: false,
  doneAt: null,
  createdAt: 1,
  ...over,
});
const withTasks = (...tasks: Task[]): State => ({ ...base, tasks });

describe('task reducer', () => {
  it('ADD_TASK trims the title, caps it at 100 chars and puts it first', () => {
    let s = reducer(base, { type: 'ADD_TASK', task: mk({ id: 'a', title: '  first  ' }) });
    s = reducer(s, { type: 'ADD_TASK', task: mk({ id: 'b', title: 'x'.repeat(150) }) });
    expect(s.tasks.map((t) => t.id)).toEqual(['b', 'a']);
    expect(s.tasks[1].title).toBe('first');
    expect(s.tasks[0].title).toHaveLength(100);
  });

  it('ADD_TASK ignores an empty title', () => {
    expect(reducer(base, { type: 'ADD_TASK', task: mk({ title: '   ' }) })).toBe(base);
  });

  it('UPDATE_TASK changes fields but refuses an empty title', () => {
    const s0 = withTasks(mk());
    const s1 = reducer(s0, { type: 'UPDATE_TASK', id: 't1', changes: { title: ' New ', due: '2026-12-01', tagId: 'g' } });
    expect(s1.tasks[0]).toMatchObject({ title: 'New', due: '2026-12-01', tagId: 'g' });
    expect(reducer(s1, { type: 'UPDATE_TASK', id: 't1', changes: { title: '' } })).toBe(s1);
  });

  it('TOGGLE_TASK marks done and undone, and clears the Bench pick', () => {
    const s0 = { ...withTasks(mk({ tagId: 'g' })), focusOn: { taskId: 't1', tagId: 'g' } };
    const s1 = reducer(s0, { type: 'TOGGLE_TASK', id: 't1', at: 500 });
    expect(s1.tasks[0]).toMatchObject({ done: true, doneAt: 500 });
    expect(s1.tasks).toHaveLength(1); // not repeating: no copy
    expect(s1.focusOn).toEqual({ taskId: null, tagId: 'g' });
    const s2 = reducer(s1, { type: 'TOGGLE_TASK', id: 't1', at: 600 });
    expect(s2.tasks[0]).toMatchObject({ done: false, doneAt: null });
  });

  it('DELETE_TASK removes the task and clears the Bench pick', () => {
    const s0 = { ...withTasks(mk(), mk({ id: 't2' })), focusOn: { taskId: 't1', tagId: null } };
    const s1 = reducer(s0, { type: 'DELETE_TASK', id: 't1' });
    expect(s1.tasks.map((t) => t.id)).toEqual(['t2']);
    expect(s1.focusOn.taskId).toBeNull();
  });

  it('POSTPONE_TASK sets due to tomorrow (also with no date, and across the year end)', () => {
    const s0 = withTasks(mk({ due: null }), mk({ id: 't2', due: '2026-12-20' }));
    let s = reducer(s0, { type: 'POSTPONE_TASK', id: 't1', at: at(2026, 12, 31, 23) });
    s = reducer(s, { type: 'POSTPONE_TASK', id: 't2', at: at(2026, 12, 31, 23) });
    expect(s.tasks.map((t) => t.due)).toEqual(['2027-01-01', '2027-01-01']);
  });

  it('TOGGLE_SUBTASK flips only that subtask', () => {
    const s0 = withTasks(
      mk({ subtasks: [{ id: 's1', title: 'a', done: false }, { id: 's2', title: 'b', done: false }] }),
    );
    const s1 = reducer(s0, { type: 'TOGGLE_SUBTASK', taskId: 't1', subId: 's2' });
    expect(s1.tasks[0].subtasks.map((x) => x.done)).toEqual([false, true]);
    const s2 = reducer(s1, { type: 'TOGGLE_SUBTASK', taskId: 't1', subId: 's2' });
    expect(s2.tasks[0].subtasks[1].done).toBe(false);
  });
});

describe('repeating tasks', () => {
  const doneAt = (task: Task, when: number) => reducer(withTasks(task), { type: 'TOGGLE_TASK', id: task.id, at: when });

  it.each([
    ['daily across the year end', 'daily', '2026-12-31', at(2026, 12, 31), '2027-01-01'],
    ['daily across a month end', 'daily', '2026-11-30', at(2026, 11, 30), '2026-12-01'],
    ['daily into a leap day', 'daily', '2028-02-28', at(2028, 2, 28), '2028-02-29'],
    ['weekly across a month end', 'weekly', '2026-01-28', at(2026, 1, 28), '2026-02-04'],
    ['weekly across the year end', 'weekly', '2026-12-29', at(2026, 12, 29), '2027-01-05'],
    ['daily with no due date uses today', 'daily', null, at(2026, 11, 30), '2026-12-01'],
    ['weekly with no due date uses today', 'weekly', null, at(2026, 11, 30), '2026-12-07'],
    ['overdue daily jumps past today', 'daily', '2026-11-20', at(2026, 11, 30), '2026-12-01'],
    ['overdue weekly keeps its weekday', 'weekly', '2026-11-20', at(2026, 11, 30), '2026-12-04'],
  ] as const)('%s', (_name, repeat, due, when, expected) => {
    const task = mk({ repeat, due, subtasks: [{ id: 's1', title: 'a', done: true }] });
    const s = doneAt(task, when);
    expect(s.tasks).toHaveLength(2);
    const [copy, orig] = s.tasks;
    expect(orig).toMatchObject({ id: 't1', done: true, doneAt: when, nextId: copy.id });
    expect(copy).toMatchObject({ due: expected, done: false, doneAt: null, repeat, title: task.title, createdAt: when });
    expect(copy.subtasks[0].done).toBe(false);
    expect(copy.nextId).toBeUndefined();
  });

  it('undo removes the untouched copy; re-doing makes just one copy', () => {
    const s1 = doneAt(mk({ repeat: 'daily', due: '2026-11-30' }), at(2026, 11, 30));
    const s2 = reducer(s1, { type: 'TOGGLE_TASK', id: 't1', at: at(2026, 11, 30, 13) });
    expect(s2.tasks).toHaveLength(1);
    expect(s2.tasks[0]).toMatchObject({ done: false, nextId: undefined });
    const s3 = reducer(s2, { type: 'TOGGLE_TASK', id: 't1', at: at(2026, 11, 30, 14) });
    expect(s3.tasks).toHaveLength(2);
  });

  it('nextDue returns null for non-repeating tasks', () => {
    expect(nextDue(mk(), '2026-11-30')).toBeNull();
  });
});

describe('tags', () => {
  it('ADD_TAG trims the name and ignores an empty one; UPDATE_TAG renames and recolors', () => {
    let s = reducer(base, { type: 'ADD_TAG', tag: { id: 'g', name: '  Work ', color: '#111' } });
    expect(reducer(s, { type: 'ADD_TAG', tag: { id: 'h', name: ' ', color: '#222' } })).toBe(s);
    s = reducer(s, { type: 'UPDATE_TAG', id: 'g', name: 'Schemes', color: '#333' });
    expect(s.tags).toEqual([{ id: 'g', name: 'Schemes', color: '#333' }]);
  });

  it('DELETE_TAG leaves its tasks untagged and clears the Bench tag', () => {
    const s0: State = {
      ...withTasks(mk({ tagId: 'g' }), mk({ id: 't2', tagId: 'other' })),
      tags: [{ id: 'g', name: 'Work', color: '#111' }, { id: 'other', name: 'X', color: '#222' }],
      focusOn: { taskId: null, tagId: 'g' },
    };
    const s1 = reducer(s0, { type: 'DELETE_TAG', id: 'g' });
    expect(s1.tags.map((t) => t.id)).toEqual(['other']);
    expect(s1.tasks.map((t) => t.tagId)).toEqual([null, 'other']);
    expect(s1.focusOn.tagId).toBeNull();
  });
});

describe('migrate() for tasks', () => {
  it('adds tasks, tags and focusOn to an older save', () => {
    const s = migrate({ caps: 50, sessions: [], settings: { focusMin: 30 } });
    expect(s.tasks).toEqual([]);
    expect(s.tags).toEqual([]);
    expect(s.focusOn).toEqual({ taskId: null, tagId: null });
    expect(s.caps).toBe(50);
  });

  it('keeps good tasks/tags, fills missing task fields and drops garbage', () => {
    const s = migrate({
      tasks: [{ id: 'a', title: 'Hi' }, { title: 'no id' }, 7, { id: 'b', title: 'R', repeat: 'hourly', done: 1 }],
      tags: [{ id: 'g', name: 'Work', color: '#111' }, { id: 'bad' }, null],
      focusOn: { taskId: 'a', tagId: 5 },
    });
    expect(s.tasks).toHaveLength(2);
    expect(s.tasks[0]).toEqual(mk({ id: 'a', title: 'Hi', createdAt: 0 }));
    expect(s.tasks[1]).toMatchObject({ id: 'b', repeat: 'none', done: true });
    expect(s.tags.map((t) => t.id)).toEqual(['g']);
    expect(s.focusOn).toEqual({ taskId: 'a', tagId: null });
  });
});

describe('date sections (mocked clock)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 31, 23, 30)); // 31 Dec 2026, 23:30 local
  });
  afterEach(() => jest.useRealTimers());

  it('sorts tasks into overdue / today / upcoming / no date / done', () => {
    const today = dayKey(Date.now());
    expect(today).toBe('2026-12-31');
    expect(sectionOf(mk({ due: '2026-12-30' }), today)).toBe('overdue');
    expect(sectionOf(mk({ due: '2026-12-31' }), today)).toBe('today');
    expect(sectionOf(mk({ due: '2027-01-01' }), today)).toBe('upcoming');
    expect(sectionOf(mk({ due: null }), today)).toBe('nodate');
    expect(sectionOf(mk({ due: '2020-01-01', done: true }), today)).toBe('done');
  });

  it('builds friendly due labels', () => {
    const today = dayKey(Date.now());
    expect(dueLabel(today, today)).toBe('Today');
    expect(dueLabel('2027-01-01', today)).toBe('Tomorrow');
    expect(dueLabel('2026-12-30', today)).toBe('Yesterday');
    expect(dueLabel('2026-12-03', today)).toBe('Thu 3 Dec');
    expect(dueLabel('2027-01-05', today)).toBe('Tue 5 Jan 2027');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});
