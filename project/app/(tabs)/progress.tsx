import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useAuth } from '@/lib/auth';
import { Colors, Spacing, BorderRadius, FontSizes } from '@/lib/theme';
import {
  getWeightEntries,
  getMealsForDate,
  getWaterForDate,
  getProfile,
} from '@/lib/database';
import {
  BarChart3,
  TrendingDown,
  TrendingUp,
  Flame,
  Scale,
  Droplets,
  Calendar,
  Target,
  Award,
  AlertCircle,
  ChevronRight,
} from 'lucide-react-native';
import Svg, { Polyline, Circle, Line, Rect, Text as SvgText, Path } from 'react-native-svg';

const CHART_WIDTH = Dimensions.get('window').width - 80;
const CHART_HEIGHT = 180;
const CHART_PADDING = 35;

type ChartMode = 'calories' | 'weight' | 'water';
type ChartRange = 7 | 14 | 30;

export default function ProgressScreen() {
  const { user } = useAuth();
  const [mode, setMode] = useState<ChartMode>('calories');
  const [range, setRange] = useState<ChartRange>(7);
  const [calorieData, setCalorieData] = useState<{ date: string; calories: number }[]>([]);
  const [waterData, setWaterData] = useState<{ date: string; water: number }[]>([]);
  const [weightData, setWeightData] = useState<{ date: string; weight: number }[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [calorieGoal, setCalorieGoal] = useState(2000);
  const [waterGoal, setWaterGoal] = useState(2500);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      // Load profile for goals
      const profile = await getProfile(user.uid);
      if (profile) {
        setCalorieGoal(profile.daily_calorie_goal || 2000);
        setWaterGoal(profile.daily_water_goal || 2500);
      }
      // Load calorie data
      const calData: { date: string; calories: number }[] = [];
      const wData: { date: string; water: number }[] = [];
      for (let i = range - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        const meals = await getMealsForDate(user.uid, dateStr);
        calData.push({ date: dateStr, calories: meals.reduce((s, m) => s + (m.estimated_calories || 0), 0) });
        const waterEntries = await getWaterForDate(user.uid, dateStr);
        wData.push({ date: dateStr, water: waterEntries.reduce((s, e) => s + (e.amount_ml || 0), 0) });
      }
      setCalorieData(calData);
      setWaterData(wData);

      // Load weight data
      const weightEntries = await getWeightEntries(user.uid, range);
      const weightD = (weightEntries || []).map((e: any) => ({ date: e.date, weight: Number(e.weight) }));
      setWeightData(weightD);
    } catch (e) {
      console.error('Load progress error:', e);
    }
  }, [user, range]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Calculate stats for all data
  const calcStats = useCallback(() => {
    const avgCalories = calorieData.length > 0 ? Math.round(calorieData.reduce((s, d) => s + d.calories, 0) / calorieData.length) : 0;
    const avgWater = waterData.length > 0 ? Math.round(waterData.reduce((s, d) => s + d.water, 0) / waterData.length) : 0;
    const todayCal = calorieData.length > 0 ? calorieData[calorieData.length - 1].calories : 0;
    const todayWater = waterData.length > 0 ? waterData[waterData.length - 1].water : 0;
    const goalDaysCalories = calorieData.filter(d => d.calories >= calorieGoal).length;
    const goalDaysWater = waterData.filter(d => d.water >= waterGoal).length;
    // streak calculation
    let calStreak = 0;
    for (let i = calorieData.length - 1; i >= 0; i--) {
      if (calorieData[i].calories >= calorieGoal * 0.8) calStreak++;
      else break;
    }
    const latestWeight = weightData.length > 0 ? weightData[weightData.length - 1].weight : null;
    const firstWeight = weightData.length > 0 ? weightData[0].weight : null;
    const weightChange = latestWeight && firstWeight ? latestWeight - firstWeight : null;
    const highestCalDay = calorieData.reduce((max, d) => d.calories > max.calories ? d : max, { date: '', calories: 0 });
    const lowestCalDay = calorieData.reduce((min, d) => d.calories < min.calories ? d : min, { date: '', calories: Infinity });
    return {
      avgCalories,
      avgWater,
      todayCal,
      todayWater,
      goalDaysCalories,
      goalDaysWater,
      calStreak,
      latestWeight,
      firstWeight,
      weightChange,
      highestCalDay,
      lowestCalDay: lowestCalDay.calories === Infinity ? { date: '', calories: 0 } : lowestCalDay,
    };
  }, [calorieData, waterData, weightData, calorieGoal, waterGoal]);
  const stats = calcStats();
  // Get data for current mode
  const getData = () => {
    if (mode === 'calories') return { data: calorieData, key: 'calories', goal: calorieGoal, unit: 'kcal' };
    if (mode === 'water') return { data: waterData, key: 'water', goal: waterGoal / 1000, unit: 'L' };
    return { data: weightData, key: 'weight', goal: undefined, unit: 'kg' };
  };
  const { data, key, goal, unit } = getData();
  const values = data.map((d: any) => d[key]);
  const maxVal = Math.max(...values, goal || 1);
  const minVal = Math.min(...values.filter((v: number) => v > 0), goal ? goal * 0.5 : 0);
  const valRange = maxVal - minVal || 1;

  const chartW = CHART_WIDTH;
  const chartH = CHART_HEIGHT - CHART_PADDING;

  // Calculate chart points
  const chartPoints = data.map((d: any, i: number) => {
    const x = CHART_PADDING + (i / Math.max(data.length - 1, 1)) * (chartW - CHART_PADDING * 2);
    const val = d[key];
    const y = CHART_PADDING + chartH - ((val - minVal) / valRange) * chartH;
    return { x, y, val, date: d.date };
  });

  const linePath = chartPoints.map((p) => `${p.x},${p.y}`).join(' ');

  // Y axis ticks
  const yAxisTicks = 5;
  const yTicks = Array.from({ length: yAxisTicks }, (_, i) => {
    const val = minVal + (valRange * i) / (yAxisTicks - 1);
    const y = CHART_PADDING + chartH - (i / (yAxisTicks - 1)) * chartH;
    return { val: Math.round(val * 10) / 10, y };
  });

  // Bar width for calories/water
  const barWidth = Math.max(10, (chartW - CHART_PADDING * 2) / data.length - 6);
  const barGap = (chartW - CHART_PADDING * 2) / data.length;
  // Color mapping
  const getModeColor = () => {
    if (mode === 'calories') return Colors.primary;
    if (mode === 'water') return Colors.blue;
    return Colors.warning;
  };
  const modeColor = getModeColor();
  const modeColorMuted = mode === 'calories' ? Colors.primaryMuted : mode === 'water' ? Colors.blueMuted : Colors.warningMuted;
  // Insights
  const getInsights = () => {
    const insights: { icon: any; title: string; subtitle: string; color: string }[] = [];
    if (stats.calStreak >= 3) {
      insights.push({
        icon: Award,
        title: `${stats.calStreak} Day Streak!`,
        subtitle: 'Keep up the consistent tracking',
        color: Colors.success,
      });
    }
    if (stats.weightChange !== null && stats.weightChange < -0.5) {
      insights.push({
        icon: TrendingDown,
        title: 'Weight Loss!',
        subtitle: `Down ${Math.abs(stats.weightChange).toFixed(1)} kg this period`,
        color: Colors.success,
      });
    }
    if (stats.weightChange !== null && stats.weightChange > 0.5) {
      insights.push({
        icon: TrendingUp,
        title: 'Weight Gain',
        subtitle: `Up ${stats.weightChange.toFixed(1)} kg this period`,
        color: Colors.warning,
      });
    }
    if (stats.goalDaysCalories >= range * 0.7) {
      insights.push({
        icon: Target,
        title: 'Goal Crusher!',
        subtitle: `Hit calorie goal ${stats.goalDaysCalories} of ${range} days`,
        color: Colors.primary,
      });
    }
    if (stats.avgCalories < calorieGoal * 0.7) {
      insights.push({
        icon: AlertCircle,
        title: 'Low Calorie Intake',
        subtitle: `Average ${stats.avgCalories} kcal is below target`,
        color: Colors.warning,
      });
    }
    return insights;
  };
  const insights = getInsights();

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.pageTitle}>Analytics</Text>

      {/* Mode Toggle */}
      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[styles.toggleBtn, mode === 'calories' && styles.toggleBtnActive]}
          onPress={() => setMode('calories')}
        >
          <Flame size={16} color={mode === 'calories' ? Colors.background : Colors.textSecondary} />
          <Text style={[styles.toggleText, mode === 'calories' && styles.toggleTextActive]}>Calories</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, mode === 'water' && styles.toggleBtnActive]}
          onPress={() => setMode('water')}
        >
          <Droplets size={16} color={mode === 'water' ? Colors.background : Colors.textSecondary} />
          <Text style={[styles.toggleText, mode === 'water' && styles.toggleTextActive]}>Water</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, mode === 'weight' && styles.toggleBtnActive]}
          onPress={() => setMode('weight')}
        >
          <Scale size={16} color={mode === 'weight' ? Colors.background : Colors.textSecondary} />
          <Text style={[styles.toggleText, mode === 'weight' && styles.toggleTextActive]}>Weight</Text>
        </TouchableOpacity>
      </View>

      {/* Range Toggle */}
      <View style={styles.rangeRow}>
        <Calendar size={16} color={Colors.textMuted} />
        <Text style={styles.rangeLabel}>Last</Text>
        {[7, 14, 30].map((r) => (
          <TouchableOpacity
            key={r}
            style={[styles.rangeBtn, range === r && styles.rangeBtnActive]}
            onPress={() => setRange(r as ChartRange)}
          >
            <Text style={[styles.rangeText, range === r && styles.rangeTextActive]}>{r} Days</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Chart Card */}
      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>
            {mode === 'calories' ? 'Calorie Intake' : mode === 'water' ? 'Water Intake' : 'Weight Trend'}
          </Text>
          <Text style={styles.chartPeriod}>{range} days</Text>
        </View>
        {data.length === 0 ? (
          <View style={styles.emptyChart}>
            <BarChart3 size={32} color={Colors.textMuted} />
            <Text style={styles.emptyChartText}>No data yet</Text>
          </View>
        ) : mode === 'calories' || mode === 'water' ? (
          <Svg width={chartW} height={CHART_HEIGHT}>
            {/* Grid lines */}
            {yTicks.map((tick, i) => (
              <Line key={`grid-${i}`} x1={CHART_PADDING} y1={tick.y} x2={chartW} y2={tick.y} stroke={Colors.border} strokeWidth={0.5} />
            ))}
            {/* Bars */}
            {data.map((d: any, i: number) => {
              const x = CHART_PADDING + i * barGap + (barGap - barWidth) / 2;
              const displayVal = mode === 'water' ? d.water / 1000 : d.calories;
              const displayGoal = mode === 'water' ? waterGoal / 1000 : calorieGoal;
              const barH = maxVal > 0 ? (displayVal / maxVal) * chartH : 0;
              const y = CHART_PADDING + chartH - barH;
              const metGoal = displayVal >= displayGoal;
              return (
                <Rect key={i} x={x} y={y} width={barWidth} height={Math.max(barH, 2)} fill={metGoal ? Colors.success : modeColor} rx={4} />
              );
            })}
            {/* Goal line */}
            {goal && (
              <>
                <Line
                  x1={CHART_PADDING}
                  y1={CHART_PADDING + chartH - ((goal - minVal) / valRange) * chartH}
                  x2={chartW - CHART_PADDING}
                  y2={CHART_PADDING + chartH - ((goal - minVal) / valRange) * chartH}
                  stroke={Colors.success}
                  strokeWidth={1.5}
                  strokeDasharray="4,4"
                />
              </>
            )}
            {/* Y axis labels */}
            {yTicks.map((tick, i) => (
              <SvgText key={`yt-${i}`} x={2} y={tick.y + 4} fill={Colors.textMuted} fontSize={10} fontFamily="Inter-Regular">
                {mode === 'water' ? `${tick.val.toFixed(1)}L` : `${tick.val}`}
              </SvgText>
            ))}
            {/* X axis labels */}
            {data.filter((_: any, i: number) => i % Math.ceil(data.length / 7) === 0).map((d: any, i: number) => {
              const origIndex = data.indexOf(d);
              const x = CHART_PADDING + origIndex * barGap + barGap / 2;
              return (
                <SvgText key={`xl-${i}`} x={x} y={CHART_HEIGHT + 10} fill={Colors.textMuted} fontSize={9} fontFamily="Inter-Regular" textAnchor="middle">
                  {new Date(d.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </SvgText>
              );
            })}
          </Svg>
        ) : (
          <Svg width={chartW} height={CHART_HEIGHT}>
            {/* Grid lines */}
            {yTicks.map((tick, i) => (
              <Line key={`grid-${i}`} x1={CHART_PADDING} y1={tick.y} x2={chartW} y2={tick.y} stroke={Colors.border} strokeWidth={0.5} />
            ))}
            {/* Line path with gradient */}
            {chartPoints.length > 1 && (
              <>
                <Polyline
                  points={linePath}
                  fill="none"
                  stroke={modeColor}
                  strokeWidth={3}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </>
            )}
            {/* Data points */}
            {chartPoints.map((p, i) => (
              <Circle key={i} cx={p.x} cy={p.y} r={5} fill={modeColor} stroke={Colors.background} strokeWidth={2} />
            ))}
            {/* Y axis labels */}
            {yTicks.map((tick, i) => (
              <SvgText key={`yt-${i}`} x={2} y={tick.y + 4} fill={Colors.textMuted} fontSize={10} fontFamily="Inter-Regular">
                {tick.val.toFixed(1)}
              </SvgText>
            ))}
            {/* X axis labels */}
            {chartPoints.filter((_: any, i: number) => i % Math.ceil(chartPoints.length / 7) === 0).map((p, i) => (
              <SvgText key={`xl-${i}`} x={p.x} y={CHART_HEIGHT + 10} fill={Colors.textMuted} fontSize={9} fontFamily="Inter-Regular" textAnchor="middle">
                {new Date(p.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </SvgText>
            ))}
          </Svg>
        )}
      </View>

      {/* Quick Stats Grid */}
      <View style={styles.quickStatsGrid}>
        <View style={[styles.quickStatCard, { backgroundColor: Colors.primaryMuted }]}>
          <Flame size={20} color={Colors.primary} />
          <Text style={styles.quickStatValue}>{stats.avgCalories}</Text>
          <Text style={styles.quickStatLabel}>Avg Calories</Text>
        </View>
        <View style={[styles.quickStatCard, { backgroundColor: Colors.blueMuted }]}>
          <Droplets size={20} color={Colors.blue} />
          <Text style={styles.quickStatValue}>{(stats.avgWater / 1000).toFixed(1)}L</Text>
          <Text style={styles.quickStatLabel}>Avg Water</Text>
        </View>
      </View>

      {/* Detailed Stats Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {mode === 'calories' ? 'Calorie Statistics' : mode === 'water' ? 'Water Statistics' : 'Weight Statistics'}
        </Text>

        <View style={styles.statsGrid}>
          {mode === 'calories' && (
            <>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Daily Average</Text>
                <Text style={styles.statValue}>{stats.avgCalories}</Text>
                <Text style={styles.statUnit}>kcal</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Highest Day</Text>
                <Text style={styles.statValue}>{stats.highestCalDay.calories}</Text>
                <Text style={styles.statUnit}>kcal</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Lowest Day</Text>
                <Text style={styles.statValue}>{stats.lowestCalDay.calories}</Text>
                <Text style={styles.statUnit}>kcal</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Goal Days</Text>
                <Text style={[styles.statValue, { color: Colors.success }]}>{stats.goalDaysCalories}</Text>
                <Text style={styles.statUnit}>/{range} days</Text>
              </View>
            </>
          )}
          {mode === 'water' && (
            <>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Daily Average</Text>
                <Text style={styles.statValue}>{(stats.avgWater / 1000).toFixed(1)}</Text>
                <Text style={styles.statUnit}>Liters</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Total Intake</Text>
                <Text style={styles.statValue}>{(waterData.reduce((s, d) => s + d.water, 0) / 1000).toFixed(1)}</Text>
                <Text style={styles.statUnit}>Liters</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Best Day</Text>
                <Text style={styles.statValue}>{(Math.max(...waterData.map(d => d.water), 0) / 1000).toFixed(1)}</Text>
                <Text style={styles.statUnit}>Liters</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Goal Days</Text>
                <Text style={[styles.statValue, { color: Colors.blue }]}>{stats.goalDaysWater}</Text>
                <Text style={styles.statUnit}>/{range} days</Text>
              </View>
            </>
          )}
          {mode === 'weight' && (
            <>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Current</Text>
                <Text style={styles.statValue}>{stats.latestWeight?.toFixed(1) || '--'}</Text>
                <Text style={styles.statUnit}>kg</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Starting</Text>
                <Text style={styles.statValue}>{stats.firstWeight?.toFixed(1) || '--'}</Text>
                <Text style={styles.statUnit}>kg</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Change</Text>
                <View style={styles.changeRow}>
                  {stats.weightChange !== null && stats.weightChange !== 0 ? (
                    <>
                      {stats.weightChange < 0 ? <TrendingDown size={18} color={Colors.success} />
 : <TrendingUp size={18} color={Colors.warning} />}
                      <Text style={[styles.statValue, {
                        color: stats.weightChange < 0 ? Colors.success : stats.weightChange > 0 ? Colors.warning : Colors.text
                      }]}>
                        {stats.weightChange > 0 ? '+' : ''}{stats.weightChange.toFixed(1)}
                      </Text>
                    </>
                  ) : (
                    <Text style={styles.statValue}>--</Text>
                  )}
                </View>
                <Text style={styles.statUnit}>kg</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Entries</Text>
                <Text style={styles.statValue}>{weightData.length}</Text>
                <Text style={styles.statUnit}>logged</Text>
              </View>
            </>
          )}
        </View>
      </View>

      {/* Progress Insights */}
      {insights.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Insights</Text>
          {insights.map((insight, i) => {
            const Icon = insight.icon;
            return (
              <View key={i} style={[styles.insightCard, { borderLeftColor: insight.color }]}>
                <View style={[styles.insightIconWrap, { backgroundColor: insight.color + '20' }]}>
                  <Icon size={20} color={insight.color} />
                </View>
                <View style={styles.insightContent}>
                  <Text style={styles.insightTitle}>{insight.title}</Text>
                  <Text style={styles.insightSubtitle}>{insight.subtitle}</Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  pageTitle: {
    color: Colors.text,
    fontSize: FontSizes.xxl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  toggleBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  toggleText: {
    color: Colors.textSecondary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Medium',
  },
  toggleTextActive: {
    color: Colors.background,
    fontWeight: '700',
  },
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  rangeLabel: {
    color: Colors.textMuted,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Regular',
    marginRight: Spacing.xs,
  },
  rangeBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  rangeBtnActive: {
    backgroundColor: Colors.primaryMuted,
    borderColor: Colors.primary,
  },
  rangeText: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Medium',
  },
  rangeTextActive: {
    color: Colors.primary,
  },
  chartCard: {
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: CHART_HEIGHT + 50,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  chartTitle: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  chartPeriod: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
  },
  emptyChart: {
    alignItems: 'center',
    justifyContent: 'center',
    height: CHART_HEIGHT,
    gap: Spacing.sm,
  },
  emptyChartText: {
    color: Colors.textMuted,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Regular',
  },
  quickStatsGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  quickStatCard: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    gap: Spacing.xs,
  },
  quickStatValue: {
    color: Colors.text,
    fontSize: FontSizes.xl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  quickStatLabel: {
    color: Colors.textSecondary,
    fontSize: FontSizes.xs,
    fontFamily: 'Inter-Regular',
  },
  section: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: FontSizes.lg,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: Spacing.md,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statCard: {
    width: '48%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  statLabel: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Medium',
    marginBottom: Spacing.xs,
  },
  statValue: {
    color: Colors.text,
    fontSize: FontSizes.xxl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  statUnit: {
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  insightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderLeftWidth: 3,
  },
  insightIconWrap: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  insightContent: {
    flex: 1,
  },
  insightTitle: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  insightSubtitle: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
  },
});
