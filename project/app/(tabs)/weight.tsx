import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useAuth } from '@/lib/auth';
import { Colors, Spacing, BorderRadius, FontSizes } from '@/lib/theme';
import { getWeightEntries, upsertWeightEntry, getWeightForDate } from '@/lib/database';
import { Scale, ChevronLeft, ChevronRight, TrendingDown, TrendingUp, Minus } from 'lucide-react-native';
import Svg, { Polyline, Circle, Line, Text as SvgText } from 'react-native-svg';

const CHART_WIDTH = Dimensions.get('window').width - 64;
const CHART_HEIGHT = 140;
const CHART_PAD = 28;

function getToday() {
  return new Date().toISOString().split('T')[0];
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function getMonthDates(year: number, month: number) {
  const dates: string[] = [];
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d);
    dates.push(date.toISOString().split('T')[0]);
  }
  return dates;
}

function getWeekDays() {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
}

export default function WeightScreen() {
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState(getToday());
  const [weightInput, setWeightInput] = useState('');
  const [weightEntries, setWeightEntries] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const entries = await getWeightEntries(user.uid, 90);
      setWeightEntries(entries || []);
      const todayEntry = await getWeightForDate(user.uid, selectedDate);
      if (todayEntry) {
        setWeightInput(String(todayEntry.weight));
      } else {
        setWeightInput('');
      }
    } catch (e) {
      console.error('Load weight error:', e);
    }
  }, [user, selectedDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const saveWeight = async () => {
    if (!user || !weightInput) return;
    const w = parseFloat(weightInput);
    if (isNaN(w) || w <= 0 || w > 500) return;
    setSaving(true);
    setSaveSuccess(false);
    try {
      await upsertWeightEntry(user.uid, selectedDate, w);
      setSaveSuccess(true);
      await loadData();
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (e) {
      console.error('Save weight error:', e);
    }
    setSaving(false);
  };

  const changeDate = (delta: number) => {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() + delta);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const changeMonth = (delta: number) => {
    let m = calendarMonth + delta;
    let y = calendarYear;
    if (m < 0) { m = 11; y--; }
    if (m > 11) { m = 0; y++; }
    setCalendarMonth(m);
    setCalendarYear(y);
  };

  const weightMap = new Map(weightEntries.map((e) => [e.date, Number(e.weight)]));
  const calendarDates = getMonthDates(calendarYear, calendarMonth);
  const today = getToday();
  const currentWeight = weightMap.get(selectedDate);

  // Find previous day with weight entry
  const prevWeightEntry = weightEntries
    .filter((e) => e.date < selectedDate)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const prevWeight = prevWeightEntry ? Number(prevWeightEntry.weight) : null;
  const weightChange = currentWeight && prevWeight ? currentWeight - prevWeight : null;

  const monthName = new Date(calendarYear, calendarMonth).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  // Mini chart data - last 7 entries
  const chartEntries = weightEntries.slice(-7);
  const chartValues = chartEntries.map((e) => Number(e.weight));
  const minW = chartValues.length > 0 ? Math.min(...chartValues) : 0;
  const maxW = chartValues.length > 0 ? Math.max(...chartValues) : 0;
  const wRange = maxW - minW || 1;
  const chartH = CHART_HEIGHT - CHART_PAD * 2;
  const chartPoints = chartEntries.map((e, i) => {
    const x = CHART_PAD + (i / Math.max(chartEntries.length - 1, 1)) * (CHART_WIDTH - CHART_PAD * 2);
    const y = CHART_PAD + chartH - ((Number(e.weight) - minW) / wRange) * chartH;
    return { x, y, weight: Number(e.weight), date: e.date };
  });
  const chartLine = chartPoints.map((p) => `${p.x},${p.y}`).join(' ');

  const yTicks = 3;
  const yAxisPoints = Array.from({ length: yTicks }, (_, i) => {
    const val = minW + (wRange * i) / (yTicks - 1);
    const y = CHART_PAD + chartH - (i / (yTicks - 1)) * chartH;
    return { val, y };
  });

  const hasChartData = chartEntries.length >= 2;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Date Selector */}
      <View style={styles.dateSelector}>
        <TouchableOpacity onPress={() => changeDate(-1)} style={styles.dateButton}>
          <ChevronLeft size={20} color={Colors.text} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setSelectedDate(getToday())}>
          <Text style={styles.dateText}>{formatDate(selectedDate)}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => changeDate(1)} style={styles.dateButton}>
          <ChevronRight size={20} color={Colors.text} />
        </TouchableOpacity>
      </View>

      {/* Weight Entry Card */}
      <View style={styles.entryCard}>
        <View style={styles.entryHeader}>
          <Scale size={22} color={Colors.warning} />
          <Text style={styles.entryLabel}>
            {selectedDate === today ? "Today's Weight" : `Weight for ${formatDate(selectedDate)}`}
          </Text>
        </View>

        {currentWeight && !weightInput && (
          <View style={styles.savedBadge}>
            <Text style={styles.savedBadgeText}>{currentWeight} kg logged</Text>
          </View>
        )}

        <View style={styles.inputRow}>
          <TextInput
            style={styles.weightInput}
            placeholder={currentWeight ? String(currentWeight) : '0.0'}
            placeholderTextColor={Colors.textMuted}
            value={weightInput}
            onChangeText={setWeightInput}
            keyboardType="decimal-pad"
            returnKeyType="done"
            maxLength={6}
          />
          <Text style={styles.unitText}>kg</Text>
        </View>

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={saveWeight}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>
            {saving ? 'Saving...' : saveSuccess ? 'Saved!' : currentWeight ? 'Update Weight' : 'Save Weight'}
          </Text>
        </TouchableOpacity>

        {weightChange !== null && (
          <View style={styles.changeRow}>
            {weightChange < 0 ? (
              <TrendingDown size={16} color={Colors.success} />
            ) : weightChange > 0 ? (
              <TrendingUp size={16} color={Colors.error} />
            ) : (
              <Minus size={16} color={Colors.textMuted} />
            )}
            <Text style={[styles.changeText, { color: weightChange < 0 ? Colors.success : weightChange > 0 ? Colors.error : Colors.textMuted }]}>
              {weightChange > 0 ? '+' : ''}{weightChange.toFixed(1)} kg from last entry
            </Text>
          </View>
        )}
      </View>

      {/* Weight Progress Chart */}
      {hasChartData && (
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Weight Trend</Text>
          <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
            {/* Y axis labels */}
            {yAxisPoints.map((tick, i) => (
              <SvgText key={`y-${i}`} x={0} y={tick.y + 4} fill={Colors.textMuted} fontSize={9} fontFamily="Inter-Regular">
                {tick.val.toFixed(1)}
              </SvgText>
            ))}
            {/* Grid lines */}
            {yAxisPoints.map((tick, i) => (
              <Line key={`g-${i}`} x1={CHART_PAD} y1={tick.y} x2={CHART_WIDTH} y2={tick.y} stroke={Colors.border} strokeWidth={0.5} />
            ))}
            {/* Line */}
            <Polyline points={chartLine} fill="none" stroke={Colors.warning} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {/* Dots with values */}
            {chartPoints.map((p, i) => (
              <View key={`dot-${i}`}>
                <Circle cx={p.x} cy={p.y} r={4} fill={Colors.warning} />
              </View>
            ))}
            {/* X labels */}
            {chartPoints.filter((_, i) => i % Math.max(1, Math.ceil(chartPoints.length / 5)) === 0 || i === chartPoints.length - 1).map((p, i) => (
              <SvgText key={`xl-${i}`} x={p.x} y={CHART_HEIGHT - 2} fill={Colors.textMuted} fontSize={8} fontFamily="Inter-Regular" textAnchor="middle">
                {new Date(p.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </SvgText>
            ))}
          </Svg>
        </View>
      )}

      {/* Calendar */}
      <View style={styles.calendarSection}>
        <View style={styles.calendarHeader}>
          <TouchableOpacity onPress={() => changeMonth(-1)}>
            <ChevronLeft size={20} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.calendarTitle}>{monthName}</Text>
          <TouchableOpacity onPress={() => changeMonth(1)}>
            <ChevronRight size={20} color={Colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.calendarWeekHeader}>
          {getWeekDays().map((day) => (
            <Text key={day} style={styles.weekDayText}>{day}</Text>
          ))}
        </View>

        <View style={styles.calendarGrid}>
          {Array.from({ length: new Date(calendarYear, calendarMonth, 1).getDay() }).map((_, i) => (
            <View key={`empty-${i}`} style={styles.calendarCell} />
          ))}
          {calendarDates.map((dateStr) => {
            const d = new Date(dateStr + 'T12:00:00');
            const day = d.getDate();
            const w = weightMap.get(dateStr);
            const isToday = dateStr === today;
            const isSelected = dateStr === selectedDate;
            const isFuture = dateStr > today;
            return (
              <TouchableOpacity
                key={dateStr}
                style={[
                  styles.calendarCell,
                  isToday && styles.calendarCellToday,
                  isSelected && styles.calendarCellSelected,
                  isFuture && styles.calendarCellFuture,
                ]}
                onPress={() => !isFuture && setSelectedDate(dateStr)}
                disabled={isFuture}
              >
                <Text style={[
                  styles.calendarCellText,
                  isToday && styles.calendarCellTextToday,
                  isSelected && styles.calendarCellTextSelected,
                  isFuture && styles.calendarCellTextFuture,
                ]}>
                  {day}
                </Text>
                {w !== undefined && (
                  <Text style={styles.calendarCellWeight} numberOfLines={1}>
                    {w}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Recent Entries */}
      <Text style={styles.sectionTitle}>Recent Entries</Text>
      {weightEntries.length === 0 ? (
        <View style={styles.empty}>
          <Scale size={32} color={Colors.textMuted} />
          <Text style={styles.emptyText}>No weight entries yet</Text>
          <Text style={styles.emptySubtext}>Enter your weight above to get started</Text>
        </View>
      ) : (
        weightEntries.slice().reverse().slice(0, 14).map((entry, index) => {
          const entryWeight = Number(entry.weight);
          const prevEntry = weightEntries.slice().reverse()[index + 1];
          const prevEntryWeight = prevEntry ? Number(prevEntry.weight) : null;
          const diff = prevEntryWeight !== null ? entryWeight - prevEntryWeight : null;
          return (
            <View key={entry.id} style={styles.historyItem}>
              <View style={styles.historyDateCol}>
                <Text style={styles.historyDayName}>
                  {new Date(entry.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' })}
                </Text>
                <Text style={styles.historyDayNum}>
                  {new Date(entry.date + 'T12:00:00').getDate()}
                </Text>
              </View>
              <View style={styles.historyInfo}>
                <Text style={styles.historyWeight}>{entryWeight.toFixed(1)} kg</Text>
                <Text style={styles.historyDateText}>{formatDate(entry.date)}</Text>
              </View>
              {diff !== null && (
                <View style={styles.historyDiff}>
                  {diff < 0 ? (
                    <TrendingDown size={14} color={Colors.success} />
                  ) : diff > 0 ? (
                    <TrendingUp size={14} color={Colors.error} />
                  ) : (
                    <Minus size={14} color={Colors.textMuted} />
                  )}
                  <Text style={[styles.historyDiffText, { color: diff < 0 ? Colors.success : diff > 0 ? Colors.error : Colors.textMuted }]}>
                    {diff > 0 ? '+' : ''}{diff.toFixed(1)}
                  </Text>
                </View>
              )}
            </View>
          );
        })
      )}

      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  dateSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.sm,
  },
  dateButton: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  dateText: {
    color: Colors.text,
    fontSize: FontSizes.lg,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  entryCard: {
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  entryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  entryLabel: {
    color: Colors.textSecondary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Medium',
  },
  savedBadge: {
    backgroundColor: Colors.primaryMuted,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  savedBadgeText: {
    color: Colors.primary,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-SemiBold',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  weightInput: {
    backgroundColor: Colors.surfaceLight,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: FontSizes.xxl,
    fontWeight: '700',
    color: Colors.text,
    width: 140,
    textAlign: 'center',
    fontFamily: 'Inter-Bold',
  },
  unitText: {
    color: Colors.textSecondary,
    fontSize: FontSizes.lg,
    fontFamily: 'Inter-Medium',
  },
  saveButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.sm,
    minWidth: 160,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    color: Colors.background,
    fontSize: FontSizes.md,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  changeText: {
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Medium',
  },
  // Chart
  chartCard: {
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chartTitle: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: Spacing.sm,
  },
  // Calendar
  calendarSection: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  calendarTitle: {
    color: Colors.text,
    fontSize: FontSizes.lg,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  calendarWeekHeader: {
    flexDirection: 'row',
    marginBottom: Spacing.xs,
  },
  weekDayText: {
    flex: 1,
    textAlign: 'center',
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    fontFamily: 'Inter-Medium',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarCell: {
    width: `${100 / 7}%` as any,
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: BorderRadius.sm,
  },
  calendarCellToday: {
    backgroundColor: Colors.surfaceLight,
  },
  calendarCellSelected: {
    backgroundColor: Colors.primaryMuted,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  calendarCellFuture: {
    opacity: 0.3,
  },
  calendarCellText: {
    color: Colors.text,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Medium',
  },
  calendarCellTextToday: {
    color: Colors.primary,
    fontWeight: '700',
  },
  calendarCellTextSelected: {
    color: Colors.primary,
    fontWeight: '700',
  },
  calendarCellTextFuture: {
    color: Colors.textMuted,
  },
  calendarCellWeight: {
    color: Colors.warning,
    fontSize: 8,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  // Recent entries
  sectionTitle: {
    color: Colors.text,
    fontSize: FontSizes.lg,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: FontSizes.lg,
    fontFamily: 'Inter-Medium',
  },
  emptySubtext: {
    color: Colors.textMuted,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Regular',
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  historyDateCol: {
    width: 44,
    alignItems: 'center',
  },
  historyDayName: {
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    fontFamily: 'Inter-Medium',
  },
  historyDayNum: {
    color: Colors.text,
    fontSize: FontSizes.lg,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  historyInfo: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  historyWeight: {
    color: Colors.text,
    fontSize: FontSizes.lg,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  historyDateText: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
  },
  historyDiff: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  historyDiffText: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
});
