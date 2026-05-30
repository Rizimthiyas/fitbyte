import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { Colors, Spacing, BorderRadius, FontSizes } from '@/lib/theme';
import {
  getDailyCalories,
  getDailyWater,
  getWeightForDate,
  getProfile,
  createProfile,
  getMealsForDate,
} from '@/lib/database';
import { Flame, Droplets, Scale, UtensilsCrossed, Plus, TrendingDown, TrendingUp, Target, CheckCircle2 } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';

function getToday() {
  return new Date().toISOString().split('T')[0];
}

// Progress Ring Component
function ProgressRing({
  progress,
  size = 140,
  strokeWidth = 10,
  color = Colors.primary,
  children,
}: {
  progress: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  children?: React.ReactNode;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - Math.min(progress, 1) * circumference;

  return (
    <View style={[styles.ringContainer, { width: size, height: size }]}>
      <Svg width={size} height={size} style={styles.ringSvg}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={Colors.surfaceLight}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.ringChildren}>{children}</View>
    </View>
  );
}

// Stat Card Component
function StatCard({
  icon: Icon,
  label,
  value,
  subtitle,
  accentColor = Colors.primary,
  onPress,
}: {
  icon: any;
  label: string;
  value: string;
  subtitle?: string;
  accentColor?: string;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.statCard}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.statIconWrap, { backgroundColor: accentColor + '20' }]}>
        <Icon size={22} color={accentColor} />
      </View>
      <View style={styles.statInfo}>
        <Text style={styles.statLabel}>{label}</Text>
        <Text style={[styles.statValue, { color: accentColor }]}>{value}</Text>
        {subtitle && <Text style={styles.statSubtitle}>{subtitle}</Text>}
      </View>
    </TouchableOpacity>
  );
}

export default function DashboardScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [calories, setCalories] = useState(0);
  const [waterMl, setWaterMl] = useState(0);
  const [weight, setWeight] = useState<number | null>(null);
  const [calorieGoal, setCalorieGoal] = useState(2000);
  const [waterGoal, setWaterGoal] = useState(2500);
  const [todayMeals, setTodayMeals] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [name, setName] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    const uid = user.uid;
    try {
      const today = getToday();
      const [cal, water, weightEntry, profile, meals] = await Promise.all([
        getDailyCalories(uid, today),
        getDailyWater(uid, today),
        getWeightForDate(uid, today),
        getProfile(uid),
        getMealsForDate(uid, today),
      ]);
      setCalories(cal);
      setWaterMl(water);
      setWeight(weightEntry?.weight ? Number(weightEntry.weight) : null);
      if (profile) {
        setCalorieGoal(profile.daily_calorie_goal || 2000);
        setWaterGoal(profile.daily_water_goal || 2500);
        setName(profile.full_name || '');
      } else {
        const displayName = user.displayName || '';
        await createProfile(uid, displayName);
        setName(displayName);
      }
      setTodayMeals(meals || []);
    } catch (e) {
      console.error('Dashboard load error:', e);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good Morning';
    if (h < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const calorieProgress = calorieGoal > 0 ? calories / calorieGoal : 0;
  const waterProgress = waterGoal > 0 ? waterMl / waterGoal : 0;
  const remainingCalories = Math.max(0, calorieGoal - calories);
  const remainingWater = Math.max(0, waterGoal - waterMl);
  const isCalorieGoalMet = calories >= calorieGoal;
  const isWaterGoalMet = waterMl >= waterGoal;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{greeting()}</Text>
          <Text style={styles.nameText}>{name || 'there'}</Text>
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push('/(tabs)/meals')}
        >
          <Plus size={22} color={Colors.background} />
        </TouchableOpacity>
      </View>

      {/* Main Calorie Card */}
      <View style={styles.calorieCard}>
        <View style={styles.calorieHeader}>
          <Text style={styles.calorieTitle}>Daily Calories</Text>
          <View style={[styles.mealCountBadge, { backgroundColor: Colors.primary + '20' }]}>
            <UtensilsCrossed size={12} color={Colors.primary} />
            <Text style={styles.mealCountText}>{todayMeals.length} meals</Text>
          </View>
        </View>

        <View style={styles.calorieRingRow}>
          <ProgressRing
            progress={calorieProgress}
            size={140}
            strokeWidth={12}
            color={isCalorieGoalMet ? Colors.success : Colors.primary}
          >
            <View style={styles.ringContent}>
              <Flame size={24} color={isCalorieGoalMet ? Colors.success : Colors.primary} />
              <Text style={[styles.ringValue, { color: isCalorieGoalMet ? Colors.success : Colors.text }]}>
                {calories}
              </Text>
              <Text style={styles.ringLabel}>kcal</Text>
            </View>
          </ProgressRing>

          <View style={styles.calorieSideInfo}>
            <Text style={styles.goalLabel}>Goal: {calorieGoal} kcal</Text>
            <Text style={styles.goalProgress}>{Math.round(calorieProgress * 100)}%</Text>

            {/* Progress Bar */}
            <View style={styles.miniProgressBg}>
              <View
                style={[
                  styles.miniProgressFill,
                  {
                    width: `${Math.min(calorieProgress * 100, 100)}%`,
                    backgroundColor: isCalorieGoalMet ? Colors.success : Colors.primary,
                  },
                ]}
              />
            </View>

            <View style={styles.remainingInfo}>
              {isCalorieGoalMet ? (
                <>
                  <CheckCircle2 size={16} color={Colors.success} />
                  <Text style={[styles.remainingText, { color: Colors.success }]}>Goal reached!</Text>
                </>
              ) : (
                <>
                  <Target size={16} color={Colors.textMuted} />
                  <Text style={styles.remainingText}>{remainingCalories} kcal remaining</Text>
                </>
              )}
            </View>
          </View>
        </View>
      </View>

      {/* Quick Stats Grid */}
      <View style={styles.statsGrid}>
        <StatCard
          icon={Droplets}
          label="Water"
          value={`${(waterMl / 1000).toFixed(1)}L`}
          subtitle={isWaterGoalMet ? 'Goal reached!' : `${(remainingWater / 1000).toFixed(1)}L remaining`}
          accentColor={Colors.blue}
          onPress={() => router.push('/(tabs)/water')}
        />
        <StatCard
          icon={Scale}
          label="Weight"
          value={weight ? `${weight.toFixed(1)} kg` : '-- kg'}
          subtitle={weight ? "Today's weight" : 'Not logged'}
          accentColor={Colors.warning}
          onPress={() => router.push('/(tabs)/weight')}
        />
      </View>

      {/* Water Progress Card */}
      <View style={styles.waterCard}>
        <View style={styles.waterHeader}>
          <View style={styles.waterTitleWrap}>
            <Droplets size={20} color={Colors.blue} />
            <Text style={styles.waterTitle}>Water Intake</Text>
          </View>
          <Text style={styles.waterRatio}>
            {waterMl}ml / {waterGoal}ml
          </Text>
        </View>

        <View style={styles.waterProgressBg}>
          <View
            style={[
              styles.waterProgressFill,
              {
                width: `${Math.min(waterProgress * 100, 100)}%`,
                backgroundColor: isWaterGoalMet ? Colors.success : Colors.blue,
              },
            ]}
          />
        </View>

        <View style={styles.waterStats}>
          <Text style={styles.waterPercent}>{Math.round(waterProgress * 100)}%</Text>
          {isWaterGoalMet ? (
            <View style={styles.waterGoalMet}>
              <CheckCircle2 size={14} color={Colors.success} />
              <Text style={[styles.waterStatusLabel, { color: Colors.success }]}>Daily goal complete</Text>
            </View>
          ) : (
            <Text style={styles.waterStatusLabel}>{remainingWater}ml to go</Text>
          )}
        </View>
      </View>

      {/* Today's Meals */}
      <View style={styles.mealsSection}>
        <View style={styles.mealsHeader}>
          <Text style={styles.sectionTitle}>Today's Meals</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/meals')}>
            <Text style={styles.seeAllText}>See all</Text>
          </TouchableOpacity>
        </View>

        {todayMeals.length === 0 ? (
          <TouchableOpacity style={styles.emptyMeals} onPress={() => router.push('/(tabs)/meals')}>
            <UtensilsCrossed size={40} color={Colors.textMuted} />
            <Text style={styles.emptyMealsTitle}>No meals logged today</Text>
            <Text style={styles.emptyMealsSubtitle}>Tap to add your first meal</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.mealsList}>
            {todayMeals.slice(0, 4).map((meal) => (
              <View key={meal.id} style={styles.mealItem}>
                <View style={styles.mealLeft}>
                  <View style={[styles.mealTypeDot, { backgroundColor: Colors.primary + '30' }]}>
                    <Flame size={12} color={Colors.primary} />
                  </View>
                  <View style={styles.mealInfo}>
                    <Text style={styles.mealName} numberOfLines={1}>
                      {meal.description || 'Meal'}
                    </Text>
                    <Text style={styles.mealTypeText}>
                      {meal.meal_type}
                    </Text>
                  </View>
                </View>
                <Text style={styles.mealCalText}>{meal.estimated_calories} kcal</Text>
              </View>
            ))}
            {todayMeals.length > 4 && (
              <TouchableOpacity style={styles.moreMealsBtn} onPress={() => router.push('/(tabs)/meals')}>
                <Text style={styles.moreMealsText}>+{todayMeals.length - 4} more meals</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  greeting: {
    color: Colors.textSecondary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Medium',
  },
  nameText: {
    color: Colors.text,
    fontSize: FontSizes.xxl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Calorie Card
  calorieCard: {
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  calorieHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  calorieTitle: {
    color: Colors.text,
    fontSize: FontSizes.lg,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  mealCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  mealCountText: {
    color: Colors.primary,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-SemiBold',
  },
  calorieRingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  ringContainer: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ringSvg: {
    position: 'absolute',
  },
  ringChildren: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  ringContent: {
    alignItems: 'center',
    gap: 2,
  },
  ringValue: {
    fontSize: 32,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  ringLabel: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
  },
  calorieSideInfo: {
    flex: 1,
    gap: Spacing.sm,
  },
  goalLabel: {
    color: Colors.textSecondary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Medium',
  },
  goalProgress: {
    color: Colors.text,
    fontSize: FontSizes.xxl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  miniProgressBg: {
    height: 8,
    backgroundColor: Colors.surfaceLight,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
  },
  miniProgressFill: {
    height: '100%',
    borderRadius: BorderRadius.full,
  },
  remainingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  remainingText: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
  },
  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statIconWrap: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statInfo: {
    flex: 1,
  },
  statLabel: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Medium',
  },
  statValue: {
    fontSize: FontSizes.xl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  statSubtitle: {
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
  },
  // Water Card
  waterCard: {
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  waterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  waterTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  waterTitle: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  waterRatio: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Medium',
  },
  waterProgressBg: {
    height: 12,
    backgroundColor: Colors.surfaceLight,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  waterProgressFill: {
    height: '100%',
    borderRadius: BorderRadius.full,
  },
  waterStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  waterPercent: {
    color: Colors.text,
    fontSize: FontSizes.xl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  waterGoalMet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  waterStatusLabel: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
  },
  // Meals Section
  mealsSection: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  mealsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: FontSizes.lg,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  seeAllText: {
    color: Colors.primary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-SemiBold',
  },
  emptyMeals: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyMealsTitle: {
    color: Colors.textMuted,
    fontSize: FontSizes.lg,
    fontFamily: 'Inter-Medium',
  },
  emptyMealsSubtitle: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
  },
  mealsList: {
    gap: Spacing.sm,
  },
  mealItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mealLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  mealTypeDot: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mealInfo: {
    flex: 1,
    gap: 2,
  },
  mealName: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  mealTypeText: {
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    textTransform: 'capitalize',
    fontFamily: 'Inter-Regular',
  },
  mealCalText: {
    color: Colors.primary,
    fontSize: FontSizes.md,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  moreMealsBtn: {
    alignItems: 'center',
    padding: Spacing.sm,
  },
  moreMealsText: {
    color: Colors.primary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-SemiBold',
  },
});
