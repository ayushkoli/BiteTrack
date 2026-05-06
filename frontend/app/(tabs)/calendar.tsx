import { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Stack } from 'expo-router';
import { ChevronLeft, ChevronRight, Flame, Zap, Droplets, Activity } from 'lucide-react-native';
import { LineChart } from 'react-native-chart-kit';
import Svg, { Circle, G } from 'react-native-svg';
import { useFoodScanner } from '../../contexts/FoodScannerContext';

const { width } = Dimensions.get('window');

const CALORIE_GOAL = 2000;
const PROTEIN_GOAL = 150;
const CARBS_GOAL = 250;
const FAT_GOAL = 65;

function toDateKey(d: Date) {
  return d.toISOString().split('T')[0];
}

function monthDays(year: number, monthIdx: number) {
  const first = new Date(year, monthIdx, 1);
  const last = new Date(year, monthIdx + 1, 0);
  const daysInMonth = last.getDate();
  const startWeekDay = first.getDay();
  const cells: Array<{ date: Date | null }> = [];
  for (let i = 0; i < startWeekDay; i++) cells.push({ date: null });
  for (let d = 1; d <= daysInMonth; d++) cells.push({ date: new Date(year, monthIdx, d) });
  while (cells.length % 7 !== 0) cells.push({ date: null });
  return cells;
}

function clamp(val: number, min: number, max: number) {
  return Math.min(Math.max(val, min), max);
}

interface RingProps {
  progress: number;
  size: number;
  strokeWidth: number;
  color: string;
  bg?: string;
}

function ProgressRing({ progress, size, strokeWidth, color, bg = '#F3F4F6' }: RingProps) {
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamp(progress, 0, 1));
  const center = size / 2;
  return (
    <Svg width={size} height={size}>
      <G rotation="-90" origin={`${center},${center}`}>
        <Circle cx={center} cy={center} r={r} stroke={bg} strokeWidth={strokeWidth} fill="none" />
        <Circle
          cx={center}
          cy={center}
          r={r}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circ}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          fill="none"
        />
      </G>
    </Svg>
  );
}

interface MacroBarProps {
  label: string;
  value: number;
  goal: number;
  color: string;
  unit?: string;
}

function MacroBar({ label, value, goal, color, unit = 'g' }: MacroBarProps) {
  const pct = clamp(value / goal, 0, 1);
  return (
    <View style={macroStyles.row}>
      <View style={macroStyles.labelRow}>
        <Text style={macroStyles.label}>{label}</Text>
        <Text style={macroStyles.value}>
          {Math.round(value)}
          <Text style={macroStyles.goal}>
            /{goal}
            {unit}
          </Text>
        </Text>
      </View>
      <View style={macroStyles.track}>
        <View
          style={[
            macroStyles.fill,
            { width: `${pct * 100}%` as any, backgroundColor: color },
          ]}
        />
      </View>
    </View>
  );
}

const macroStyles = StyleSheet.create({
  row: { marginBottom: 18 },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    alignItems: 'center',
  },
  label: {
    fontSize: 11,
    color: '#9CA3AF',
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  value: { fontSize: 13, fontWeight: '700', color: '#111111' },
  goal: { fontWeight: '400', color: '#D1D5DB' },
  track: {
    height: 5,
    backgroundColor: '#F1F5F9',
    borderRadius: 99,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 99 },
});

export default function CalendarScreen() {
  const { getTrackedDates, getDailyTracking } = useFoodScanner();
  const trackedDates = getTrackedDates();
  const trackedSet = useMemo(() => new Set(trackedDates), [trackedDates]);
  const now = new Date();
  const [monthCursor, setMonthCursor] = useState(
    new Date(now.getFullYear(), now.getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(toDateKey(now));
  const todayKey = toDateKey(now);

  const days = monthDays(monthCursor.getFullYear(), monthCursor.getMonth());
  const selected = getDailyTracking(selectedDate);

  const calPct = clamp(selected.totalCalories / CALORIE_GOAL, 0, 1);

  const weekSeries = useMemo(() => {
    const labels: string[] = [];
    const data: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = toDateKey(d);
      labels.push(i === 0 ? 'Today' : `${d.getDate()}`);
      data.push(Math.round(getDailyTracking(key).totalCalories));
    }
    return { labels, data };
  }, [getDailyTracking]);

  const streak = useMemo(() => {
    let count = 0;
    const d = new Date();
    while (true) {
      const key = toDateKey(d);
      if (!trackedSet.has(key)) break;
      count++;
      d.setDate(d.getDate() - 1);
    }
    return count;
  }, [trackedSet]);

  const isToday = selectedDate === todayKey;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Calendar</Text>
          <Text style={styles.headerSub}>Track your daily nutrition</Text>
        </View>
        {streak > 0 && (
          <View style={styles.streakBadge}>
            <Flame size={13} color="#F97316" />
            <Text style={styles.streakText}>{streak}d streak</Text>
          </View>
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Month Navigator */}
        <View style={styles.monthRow}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() =>
              setMonthCursor(
                new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1)
              )
            }
            activeOpacity={0.7}
          >
            <ChevronLeft size={15} color="#374151" />
          </TouchableOpacity>
          <Text style={styles.monthTitle}>
            {monthCursor.toLocaleString(undefined, { month: 'long', year: 'numeric' })}
          </Text>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() =>
              setMonthCursor(
                new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1)
              )
            }
            activeOpacity={0.7}
          >
            <ChevronRight size={15} color="#374151" />
          </TouchableOpacity>
        </View>

        {/* Calendar Grid */}
        <View style={styles.calendarCard}>
          <View style={styles.weekRow}>
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d, idx) => (
              <Text key={`${d}-${idx}`} style={styles.weekLabel}>
                {d}
              </Text>
            ))}
          </View>
          <View style={styles.calendarGrid}>
            {days.map((cell, idx) => {
              if (!cell.date) return <View key={`e-${idx}`} style={styles.dayCell} />;
              const key = toDateKey(cell.date);
              const active = key === selectedDate;
              const isToday = key === todayKey;
              const hasData = trackedSet.has(key);
              return (
                <TouchableOpacity
                  key={key}
                  style={[
                    styles.dayCell,
                    isToday && !active && styles.todayCell,
                    active && styles.dayCellActive,
                  ]}
                  onPress={() => setSelectedDate(key)}
                  activeOpacity={0.65}
                >
                  <Text
                    style={[
                      styles.dayText,
                      isToday && styles.todayText,
                      active && styles.dayTextActive,
                    ]}
                  >
                    {cell.date.getDate()}
                  </Text>
                  {hasData && !isToday && (
                    <View style={[styles.dot, active && styles.dotActive]} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Selected Day Header */}
        <View style={styles.dayHeader}>
          <View>
            <Text style={styles.dayLabel}>
              {isToday
                ? 'Today'
                : new Date(selectedDate + 'T00:00:00').toLocaleDateString(undefined, {
                    weekday: 'long',
                    month: 'short',
                    day: 'numeric',
                  })}
            </Text>
            <Text style={styles.daySubLabel}>{selectedDate}</Text>
          </View>
          <View style={styles.dayBadge}>
            <Text style={styles.dayBadgeText}>
              {selected.foods.length} {selected.foods.length === 1 ? 'entry' : 'entries'}
            </Text>
          </View>
        </View>

        {/* Calorie Ring Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Calories</Text>
          <View style={styles.ringRow}>
            <View style={styles.ringWrap}>
              <ProgressRing
                progress={calPct}
                size={116}
                strokeWidth={10}
                color="#111111"
                bg="#F1F5F9"
              />
              <View style={styles.ringCenter}>
                <Text style={styles.ringValue}>
                  {Math.round(selected.totalCalories)}
                </Text>
                <Text style={styles.ringUnit}>kcal</Text>
              </View>
            </View>
            <View style={styles.ringStats}>
              <View style={styles.statItem}>
                <View style={[styles.statDot, { backgroundColor: '#111111' }]} />
                <View>
                  <Text style={styles.statNum}>{Math.round(selected.totalCalories)}</Text>
                  <Text style={styles.statLab}>consumed</Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.statItem}>
                <View style={[styles.statDot, { backgroundColor: '#E5E7EB', borderColor: '#D1D5DB' }]} />
                <View>
                  <Text style={styles.statNum}>
                    {Math.max(0, CALORIE_GOAL - Math.round(selected.totalCalories))}
                  </Text>
                  <Text style={styles.statLab}>remaining</Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.statItem}>
                <View style={[styles.statDot, { backgroundColor: '#9CA3AF' }]} />
                <View>
                  <Text style={styles.statNum}>{CALORIE_GOAL}</Text>
                  <Text style={styles.statLab}>goal</Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* Macro Breakdown */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Macros</Text>
          <MacroBar label="Protein" value={selected.totalProtein} goal={PROTEIN_GOAL} color="#EF4444" />
          <MacroBar label="Carbs" value={selected.totalCarbs} goal={CARBS_GOAL} color="#22C55E" />
          <MacroBar label="Fat" value={selected.totalFat} goal={FAT_GOAL} color="#EAB308" />
        </View>

        {/* Quick Stats */}
        <View style={styles.statsGrid}>
          {[
            {
              icon: <Zap size={15} color="#DC2626" />,
              label: 'Protein',
              val: `${Math.round(selected.totalProtein)}g`,
              accent: '#FEF2F2',
              border: '#FECACA',
              text: '#DC2626',
              iconBg: '#FEE2E2',
            },
            {
              icon: <Activity size={15} color="#16A34A" />,
              label: 'Carbs',
              val: `${Math.round(selected.totalCarbs)}g`,
              accent: '#F0FDF4',
              border: '#BBF7D0',
              text: '#16A34A',
              iconBg: '#DCFCE7',
            },
            {
              icon: <Droplets size={15} color="#CA8A04" />,
              label: 'Fat',
              val: `${Math.round(selected.totalFat)}g`,
              accent: '#FEFCE8',
              border: '#FEF08A',
              text: '#CA8A04',
              iconBg: '#FEF9C3',
            },
            {
              icon: <Flame size={15} color="#7C3AED" />,
              label: 'Foods',
              val: `${selected.foods.length}`,
              accent: '#F5F3FF',
              border: '#DDD6FE',
              text: '#7C3AED',
              iconBg: '#EDE9FE',
            },
          ].map(({ icon, label, val, accent, border, text, iconBg }) => (
            <View
              key={label}
              style={[styles.statCard, { backgroundColor: accent, borderColor: border }]}
            >
              <View style={[styles.statIcon, { backgroundColor: iconBg }]}>{icon}</View>
              <Text style={[styles.statCardVal, { color: text }]}>{val}</Text>
              <Text style={[styles.statCardLab, { color: text }]}>{label}</Text>
            </View>
          ))}
        </View>

        {/* 7-Day Chart */}
        <View style={styles.card}>
          <View style={styles.chartHeader}>
            <View>
              <Text style={styles.cardTitle}>7-Day Calories</Text>
              <Text style={styles.chartSubtitle}>Daily intake overview</Text>
            </View>
            <View style={styles.avgBadge}>
              <Text style={styles.avgText}>
                avg{' '}
                {Math.round(
                  weekSeries.data.reduce((a, b) => a + b, 0) /
                    (weekSeries.data.filter(Boolean).length || 1)
                )}{' '}
                kcal
              </Text>
            </View>
          </View>
          <LineChart
            data={{
              labels: weekSeries.labels,
              datasets: [{ data: weekSeries.data.length ? weekSeries.data : [0] }],
            }}
            width={width - 64}
            height={176}
            withShadow={false}
            withInnerLines={false}
            withOuterLines={false}
            withDots={true}
            chartConfig={{
              backgroundGradientFrom: '#FFFFFF',
              backgroundGradientTo: '#FFFFFF',
              decimalPlaces: 0,
              color: (opacity = 1) => `rgba(17, 17, 17, ${opacity})`,
              labelColor: () => '#C4C9D4',
              propsForDots: {
                r: '4',
                strokeWidth: '2',
                stroke: '#111111',
                fill: '#FFFFFF',
              },
              propsForLabels: { fontSize: 10, fontWeight: '600' },
            }}
            bezier
            style={{ borderRadius: 12, marginTop: 16, marginLeft: -14 }}
          />
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // ─── Root ───────────────────────────────────────────────
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  // ─── Header ─────────────────────────────────────────────
  header: {
    paddingTop: Platform.OS === 'ios' ? 62 : 42,
    paddingHorizontal: 22,
    paddingBottom: 18,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    // Subtle lift shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.7,
  },
  headerSub: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 3,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF7ED',
    borderRadius: 22,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#FED7AA',
    marginBottom: 2,
    // Tiny glow
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#EA580C',
    letterSpacing: 0.2,
  },

  // ─── Scroll Content ──────────────────────────────────────
  content: {
    padding: 20,
    gap: 14,
  },

  // ─── Month Navigator ─────────────────────────────────────
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginBottom: 2,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  monthTitle: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
  },

  // ─── Calendar Card ───────────────────────────────────────
  calendarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  weekLabel: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    color: '#CBD5E1',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
  },
  todayCell: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  dayCellActive: {
    backgroundColor: '#0F172A',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  dayText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  todayText: {
    fontWeight: '800',
    color: '#0F172A',
  },
  dayTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  dot: {
    marginTop: 3,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
  },
  dotActive: {
    backgroundColor: 'rgba(255,255,255,0.6)',
  },

  // ─── Day Header ──────────────────────────────────────────
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginTop: 2,
  },
  dayLabel: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  daySubLabel: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
    fontWeight: '500',
  },
  dayBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dayBadgeText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },

  // ─── Cards ───────────────────────────────────────────────
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 16,
    letterSpacing: -0.2,
  },

  // ─── Calorie Ring ─────────────────────────────────────────
  ringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
  },
  ringWrap: {
    position: 'relative',
    width: 116,
    height: 116,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  ringValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  ringUnit: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
    letterSpacing: 0.3,
    marginTop: 1,
  },
  ringStats: {
    flex: 1,
    gap: 12,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statNum: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  statLab: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginLeft: 19,
  },

  // ─── Quick Stat Cards ─────────────────────────────────────
  statsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    alignItems: 'flex-start',
    borderWidth: 1,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statCardVal: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  statCardLab: {
    fontSize: 10,
    fontWeight: '700',
    opacity: 0.65,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },

  // ─── 7-Day Chart ─────────────────────────────────────────
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  chartSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
    marginTop: 2,
    marginBottom: 0,
  },
  avgBadge: {
    backgroundColor: '#F8FAFC',
    borderRadius: 22,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 2,
  },
  avgText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    letterSpacing: 0.1,
  },
});