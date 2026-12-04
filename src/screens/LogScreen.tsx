// Hustle Log: stats by Day / Week / Month / Year, tag breakdown and the session list.
// The math lives in src/stats/aggregate.ts. Settings open from the gear button.

import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import GoalCard from '../components/GoalCard';
import { findGift } from '../data/catalog';
import { claimableCount } from '../state/progress';
import { useStore } from '../state/store';
import { Period, aggregate, isCurrentPeriod, periodTitle, sessionsInPeriod, shiftAnchor, streakDays } from '../stats/aggregate';
import { Palette, shadow, useTheme, useThemedStyles } from '../theme';
import { UiIcon } from '../art/ui/Icons';
import { GiftArt } from '../art/items/ItemArt';

const PERIODS: { id: Period; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
];
const LIST_MAX = 50; // sessions shown in the list (the rest are summarized)
const NO_TAG = '#B9AC98';

export default function LogScreen() {
  const C = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state } = useStore();
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState(() => Date.now()); // any moment inside the shown period
  const now = Date.now();
  const streak = streakDays(state.sessions, now);
  const atLatest = isCurrentPeriod(period, anchor, now) || anchor > now;

  const tagsById = useMemo(() => new Map(state.tags.map((t) => [t.id, t])), [state.tags]);
  const stats = useMemo(
    () => aggregate(state.sessions, period, anchor, state.tags.map((t) => t.id)),
    [state.sessions, state.tags, period, anchor],
  );
  const list = useMemo(() => sessionsInPeriod(state.sessions, period, anchor), [state.sessions, period, anchor]);
  const max = Math.max(1, ...stats.bars.map((b) => b.minutes));
  const empty = stats.successCount + stats.failCount === 0;
  const toClaim = claimableCount(state.quests);
  const unread = state.letters.filter((l) => !l.read).length;

  const Stat = ({ label, value }: { label: string; value: string }) => (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headRow}>
        <Text style={styles.title}>Hustle Log</Text>
        <Pressable style={styles.gear} hitSlop={8} onPress={() => router.push('/settings')} accessibilityLabel="Settings">
          <UiIcon name="settings" size={28} />
        </Pressable>
      </View>
      {streak > 0 ? (
        <View style={styles.streakRow}>
          <UiIcon name="streak" size={22} />
          <Text style={[styles.streak, { marginBottom: 0 }]}>{`${streak}-day streak`}</Text>
        </View>
      ) : (
        <Text style={styles.streak}>No streak yet. The bench is patient.</Text>
      )}

      {/* Quests, titles and letters open above the tabs */}
      <View style={styles.links}>
        <Pressable style={styles.link} onPress={() => router.push('/quests')}>
          <UiIcon name="plan" size={24} />
          <Text style={styles.linkText}>The Business Plan{toClaim > 0 ? ` (${toClaim})` : ''}</Text>
        </Pressable>
        <Pressable style={styles.link} onPress={() => router.push('/achievements')}>
          <UiIcon name="titles" size={24} />
          <Text style={styles.linkText}>Titles</Text>
        </Pressable>
        <Pressable
          style={styles.link}
          onPress={() => router.push('/letters')}
          accessibilityRole="button"
          accessibilityLabel={unread > 0 ? `Letters, ${unread} unread` : 'Letters'}
        >
          <UiIcon name="letter" size={24} />
          <Text style={styles.linkText}>Letters</Text>
          {unread > 0 && <View style={styles.unread} />}
        </Pressable>
      </View>
      <GoalCard />
      <View style={{ height: 12 }} />

      {/* Day / Week / Month / Year */}
      <View style={styles.tabs}>
        {PERIODS.map((p) => (
          <Pressable
            key={p.id}
            style={[styles.tab, period === p.id && styles.tabOn]}
            onPress={() => {
              setPeriod(p.id);
              setAnchor(Date.now()); // jump back to "now" when switching
            }}
          >
            <Text style={[styles.tabText, period === p.id && { color: C.onAccent }]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Previous / next period */}
      <View style={styles.nav}>
        <Pressable hitSlop={12} style={styles.arrow} onPress={() => setAnchor(shiftAnchor(period, anchor, -1))} accessibilityLabel="Previous period">
          <Text style={styles.arrowText}>‹</Text>
        </Pressable>
        <Text style={styles.navTitle}>{periodTitle(period, anchor)}</Text>
        <Pressable
          hitSlop={12}
          style={[styles.arrow, atLatest && { opacity: 0.25 }]}
          disabled={atLatest}
          onPress={() => setAnchor(shiftAnchor(period, anchor, 1))}
          accessibilityLabel="Next period"
        >
          <Text style={styles.arrowText}>›</Text>
        </Pressable>
      </View>

      {/* Bar chart made of plain Views */}
      <View style={styles.card}>
        <Text style={styles.chartTitle}>Quarterly earnings report</Text>
        {stats.totalMinutes === 0 ? (
          <Text style={styles.empty}>No focus here yet. The board meeting was rescheduled to "later".</Text>
        ) : (
          <>
            <View style={styles.chart}>
              {stats.bars.map((b, i) => (
                <View key={i} style={styles.barCol}>
                  {i === stats.bestIndex && <UiIcon name="crown" size={16} label={`Best: ${b.label}, ${b.minutes} min`} style={styles.crown} />}
                  <View style={[styles.bar, { height: `${(b.minutes / max) * 100}%` }, i === stats.bestIndex && { backgroundColor: C.cap }]} />
                </View>
              ))}
            </View>
            <View style={styles.axis}>
              {stats.bars.map((b, i) => (
                <View key={i} style={styles.axisCell}>
                  <Text style={styles.axisText}>{b.label}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </View>

      <View style={styles.grid}>
        <Stat label="focus minutes" value={String(stats.totalMinutes)} />
        <Stat label="sessions" value={String(stats.successCount)} />
        <Stat label="gave up" value={String(stats.failCount)} />
        <Stat label="success rate" value={empty ? '-' : `${stats.successRate}%`} />
      </View>

      {/* Minutes per tag */}
      {stats.byTag.length > 0 && (
        <>
          <Text style={styles.h2}>By tag</Text>
          <View style={styles.card}>
            {stats.byTag.map((slice) => {
              const tag = slice.tagId ? tagsById.get(slice.tagId) : undefined;
              const color = tag?.color ?? NO_TAG;
              return (
                <View key={slice.tagId ?? 'none'} style={styles.tagRow}>
                  <View style={styles.tagHead}>
                    <View style={[styles.dot, { backgroundColor: color }]} />
                    <Text style={styles.tagName} numberOfLines={1}>
                      {tag?.name ?? 'Untagged'}
                    </Text>
                    <Text style={styles.muted}>
                      {slice.minutes} min · {slice.pct}%
                    </Text>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${Math.max(2, slice.pct)}%`, backgroundColor: color }]} />
                  </View>
                </View>
              );
            })}
          </View>
        </>
      )}

      <Text style={styles.h2}>Sessions</Text>
      {list.length === 0 && <Text style={styles.muted}>No sessions in this period.</Text>}
      {list.slice(0, LIST_MAX).map((s) => {
        const g = findGift(s.itemId);
        const task = s.taskId ? state.tasks.find((t) => t.id === s.taskId) : undefined;
        const tag = s.tagId ? tagsById.get(s.tagId) : undefined;
        const what = s.taskId ? (task?.title ?? 'Deleted task') : tag?.name;
        return (
          <View key={s.id} style={styles.row}>
            <GiftArt id={s.itemId} size={34} label={null} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{s.success ? `${s.minutes} min of focus` : `Gave up after ${s.minutes} min`}</Text>
              {!!what && (
                <Text style={styles.rowWhat} numberOfLines={1}>
                  {tag && <Text style={{ color: tag.color }}>● </Text>}
                  {what}
                </Text>
              )}
              <Text style={styles.muted}>
                {new Date(s.startedAt).toLocaleDateString()} · {new Date(s.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {g?.name}
              </Text>
            </View>
          </View>
        );
      })}
      {list.length > LIST_MAX && <Text style={[styles.muted, { marginTop: 8 }]}>...and {list.length - LIST_MAX} more.</Text>}
    </ScrollView>
  );
}

const makeStyles = (C: Palette) => StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 28, fontWeight: '800', color: C.ink },
  gear: { padding: 6 },
  streak: { color: C.inkSoft, fontWeight: '700', marginBottom: 12 },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  links: { flexDirection: 'row', gap: 8 },
  link: { flex: 1, flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 3, paddingVertical: 8, paddingHorizontal: 4, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  linkText: { fontWeight: '800', color: C.ink, fontSize: 13, textAlign: 'center', flexShrink: 1 },
  unread: { position: 'absolute', top: 8, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent },
  tabs: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 18, padding: 4, borderWidth: 1, borderColor: C.line },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 14, alignItems: 'center' },
  tabOn: { backgroundColor: C.ink },
  tabText: { fontWeight: '800', color: C.ink },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 10 },
  arrow: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 30, fontWeight: '800', color: C.ink },
  navTitle: { fontWeight: '800', color: C.ink, fontSize: 15 },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 14, ...shadow },
  chartTitle: { fontWeight: '800', color: C.inkSoft, fontSize: 12, letterSpacing: 0.5, marginBottom: 8, textTransform: 'uppercase' },
  empty: { color: C.inkSoft, textAlign: 'center', paddingVertical: 36 },
  chart: { height: 140, flexDirection: 'row', alignItems: 'flex-end', paddingTop: 18 },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', marginHorizontal: 1 },
  bar: { width: '80%', minHeight: 0, backgroundColor: C.accent, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  crown: { marginBottom: 1 },
  axis: { flexDirection: 'row', marginTop: 4 },
  axisCell: { flex: 1, alignItems: 'center' },
  axisText: { width: 28, fontSize: 9, color: C.inkSoft, textAlign: 'center' }, // wider than a thin bar, so "30" never wraps
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  stat: { width: '48%', flexGrow: 1, backgroundColor: C.card, borderRadius: 16, padding: 14, ...shadow },
  statValue: { fontSize: 26, fontWeight: '800', color: C.ink },
  statLabel: { color: C.inkSoft, fontSize: 13 },
  h2: { fontSize: 18, fontWeight: '800', color: C.ink, marginTop: 24, marginBottom: 8 },
  tagRow: { marginBottom: 10 },
  tagHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  tagName: { flex: 1, fontWeight: '700', color: C.ink },
  dot: { width: 12, height: 12, borderRadius: 6 },
  track: { height: 8, backgroundColor: C.line, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line },
  rowTitle: { fontWeight: '700', color: C.ink },
  rowWhat: { color: C.ink, fontSize: 13 },
  muted: { color: C.inkSoft, fontSize: 12 },
});
