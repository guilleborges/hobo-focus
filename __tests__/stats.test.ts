import { aggregate, isCurrentPeriod, periodRange, periodTitle, sessionsInPeriod, shiftAnchor, streakDays } from '../src/stats/aggregate';

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const ok = (t: number, minutes = 25, tagId?: string | null) => ({ startedAt: t, minutes, success: true, tagId });
const fail = (t: number) => ({ startedAt: t, minutes: 10, success: false });

// Wed 2 Dec 2026
const anchor = at(2026, 12, 2);

describe('periodRange / navigation', () => {
  it('week starts on Monday', () => {
    const { start, end } = periodRange('week', anchor);
    expect(start).toBe(at(2026, 11, 30, 0));
    expect(end).toBe(at(2026, 12, 7, 0));
    // A Sunday belongs to the week that started the Monday before
    expect(periodRange('week', at(2026, 12, 6)).start).toBe(at(2026, 11, 30, 0));
  });

  it('shifts and titles periods across year boundaries', () => {
    expect(periodTitle('month', shiftAnchor('month', at(2027, 1, 15), -1))).toBe('December 2026');
    expect(periodTitle('year', shiftAnchor('year', anchor, 1))).toBe('2027');
    expect(periodTitle('day', shiftAnchor('day', at(2026, 12, 31), 1))).toBe('Fri 1 Jan 2027');
    expect(periodTitle('week', anchor)).toBe('30 Nov - 6 Dec 2026');
    expect(isCurrentPeriod('week', anchor, at(2026, 12, 6, 23))).toBe(true);
    expect(isCurrentPeriod('week', anchor, at(2026, 12, 7, 0))).toBe(false);
  });
});

describe('aggregate()', () => {
  it('Day: 24 hourly bars; a session crossing midnight counts on its start day/hour', () => {
    const sessions = [ok(at(2026, 12, 2, 9), 25), ok(at(2026, 12, 2, 23, 50), 30), ok(at(2026, 12, 3, 0, 10), 50)];
    const s = aggregate(sessions, 'day', anchor);
    expect(s.bars).toHaveLength(24);
    expect(s.bars[9].minutes).toBe(25);
    expect(s.bars[23].minutes).toBe(30);
    expect(s.totalMinutes).toBe(55);
    expect(s.bestIndex).toBe(23);
    expect(aggregate(sessions, 'day', at(2026, 12, 3)).totalMinutes).toBe(50);
  });

  it('Week: 7 bars Mon-Sun', () => {
    const s = aggregate([ok(at(2026, 11, 30), 20), ok(at(2026, 12, 6), 40), ok(at(2026, 12, 7), 99)], 'week', anchor);
    expect(s.bars.map((b) => b.label)).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
    expect(s.bars[0].minutes).toBe(20);
    expect(s.bars[6].minutes).toBe(40);
    expect(s.totalMinutes).toBe(60);
  });

  it('Month: one bar per day (Feb leap year = 29, Dec = 31)', () => {
    expect(aggregate([], 'month', at(2028, 2, 10)).bars).toHaveLength(29);
    expect(aggregate([], 'month', at(2027, 2, 10)).bars).toHaveLength(28);
    const s = aggregate([ok(at(2026, 12, 31), 45), ok(at(2027, 1, 1), 10)], 'month', anchor);
    expect(s.bars).toHaveLength(31);
    expect(s.bars[30].minutes).toBe(45);
    expect(s.totalMinutes).toBe(45);
  });

  it('Year: 12 monthly bars', () => {
    const s = aggregate([ok(at(2026, 1, 1, 0), 10), ok(at(2026, 12, 31, 23, 59), 20), ok(at(2025, 12, 31), 99)], 'year', anchor);
    expect(s.bars).toHaveLength(12);
    expect(s.bars[0].minutes).toBe(10);
    expect(s.bars[11].minutes).toBe(20);
    expect(s.totalMinutes).toBe(30);
  });

  it('only successful sessions count as minutes; fails are counted apart', () => {
    const s = aggregate([ok(at(2026, 12, 2, 8), 25), fail(at(2026, 12, 2, 9)), fail(at(2026, 12, 2, 10))], 'day', anchor);
    expect(s).toMatchObject({ totalMinutes: 25, successCount: 1, failCount: 2, successRate: 33 });
  });

  it('zero sessions: success rate 0, no best bar, no tags', () => {
    const s = aggregate([], 'week', anchor);
    expect(s).toMatchObject({ totalMinutes: 0, successCount: 0, failCount: 0, successRate: 0, bestIndex: -1, byTag: [] });
  });

  it('tag breakdown: deleted tags and missing tags become Untagged, biggest first', () => {
    const t = at(2026, 12, 2);
    const sessions = [ok(t, 30, 'work'), ok(t, 10, 'gone'), ok(t, 10, undefined), ok(t, 50, 'work')];
    const s = aggregate(sessions, 'day', anchor, ['work']);
    expect(s.byTag).toEqual([
      { tagId: 'work', minutes: 80, pct: 80 },
      { tagId: null, minutes: 20, pct: 20 },
    ]);
  });

  it('sessionsInPeriod and streakDays', () => {
    const sessions = [ok(at(2026, 12, 1)), ok(at(2026, 12, 2)), fail(at(2026, 12, 3)), ok(at(2026, 11, 29))];
    expect(sessionsInPeriod(sessions, 'day', anchor)).toHaveLength(1);
    expect(streakDays(sessions, at(2026, 12, 3))).toBe(2); // today empty -> count from yesterday
    expect(streakDays([], at(2026, 12, 3))).toBe(0);
  });
});
