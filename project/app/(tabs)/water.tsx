import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { useAuth } from '@/lib/auth';
import { Colors, Spacing, BorderRadius, FontSizes } from '@/lib/theme';
import { getWaterForDate, addWaterEntry, deleteWaterEntry, getProfile } from '@/lib/database';
import { Droplets, Plus, Trash2, ChevronLeft, ChevronRight, Target, CheckCircle2 } from 'lucide-react-native';
import { Timestamp } from 'firebase/firestore';
import HydrationQuest from '@/components/HydrationQuest';

function getToday() {
  return new Date().toISOString().split('T')[0];
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatTime(timestamp: any): string {
  let date: Date;
  if (timestamp?.toDate) {
    date = timestamp.toDate();
  } else if (timestamp instanceof Date) {
    date = timestamp;
  } else {
    return '';
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const QUICK_AMOUNTS = [
  { ml: 150, label: 'Glass' },
  { ml: 250, label: 'Mug' },
  { ml: 330, label: 'Can' },
  { ml: 500, label: 'Bottle' },
  { ml: 750, label: 'Large' },
  { ml: 1000, label: '1L' },
];

export default function WaterScreen() {
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState(getToday());
  const [entries, setEntries] = useState<any[]>([]);
  const [waterGoal, setWaterGoal] = useState(2500);
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [waterData, profile] = await Promise.all([
        getWaterForDate(user.uid, selectedDate),
        getProfile(user.uid),
      ]);
      setEntries(waterData || []);
      if (profile) setWaterGoal(profile.daily_water_goal || 2500);
    } catch (e) {
      console.error('Load water error:', e);
    }
  }, [user, selectedDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reset to today at midnight
  useEffect(() => {
    const now = new Date();
    const msUntilMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();
    const timeout = setTimeout(() => {
      setSelectedDate(getToday());
      loadData();
    }, msUntilMidnight);
    return () => clearTimeout(timeout);
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const changeDate = (delta: number) => {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() + delta);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const addWater = async (amountMl: number) => {
    if (!user) return;
    setAdding(amountMl);
    try {
      await addWaterEntry(user.uid, selectedDate, amountMl);
      await loadData();
    } catch (e) {
      console.error('Add water error:', e);
    }
    setAdding(null);
  };

  const removeEntry = async (entryId: string) => {
    try {
      await deleteWaterEntry(entryId);
      await loadData();
    } catch (e) {
      console.error('Delete water error:', e);
    }
  };

  const confirmDelete = (entryId: string, amountMl: number) => {
    Alert.alert(
      'Delete Entry',
      `Remove ${amountMl}ml from today's log?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => removeEntry(entryId) },
      ]
    );
  };

  const totalMl = entries.reduce((sum, e) => sum + (e.amount_ml || 0), 0);
  const progress = waterGoal > 0 ? Math.min(totalMl / waterGoal, 1) : 0;
  const remaining = Math.max(0, waterGoal - totalMl);
  const isGoalReached = totalMl >= waterGoal;
  const isToday = selectedDate === getToday();

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      showsVerticalScrollIndicator={false}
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

      {/* Progress Card */}
      <View style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <Droplets size={28} color={Colors.blue} />
          <Text style={styles.progressTitle}>
            {isToday ? "Today's Intake" : `Intake for ${formatDate(selectedDate)}`}
          </Text>
        </View>

        {/* Big Number Display */}
        <View style={styles.waterDisplay}>
          <Text style={styles.waterAmountMain}>{(totalMl / 1000).toFixed(2)}</Text>
          <Text style={styles.waterAmountUnit}>L</Text>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressBarContainer}>
          <View style={styles.progressBarBg}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${progress * 100}%`,
                  backgroundColor: isGoalReached ? Colors.success : Colors.blue,
                },
              ]}
            />
          </View>
          <Text style={styles.progressPercent}>{Math.round(progress * 100)}%</Text>
        </View>

        {/* Goal Status */}
        <View style={styles.goalStatus}>
          {isGoalReached ? (
            <View style={styles.goalReached}>
              <CheckCircle2 size={20} color={Colors.success} />
              <Text style={styles.goalReachedText}>Goal reached!</Text>
            </View>
          ) : (
            <View style={styles.goalRemaining}>
              <Target size={18} color={Colors.textSecondary} />
              <Text style={styles.goalRemainingText}>
                {(remaining / 1000).toFixed(1)}L remaining ({remaining}ml)
              </Text>
            </View>
          )}
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{totalMl}</Text>
            <Text style={styles.statLabel}>ml total</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{waterGoal}</Text>
            <Text style={styles.statLabel}>ml goal</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{entries.length}</Text>
            <Text style={styles.statLabel}>entries</Text>
          </View>
        </View>
      </View>

      {/* Hydration Quest */}
      {isToday && (
        <HydrationQuest totalMl={totalMl} onDrink={addWater} adding={adding} />
      )}

      {/* Quick Add Buttons */}
      <Text style={styles.sectionTitle}>Quick Add</Text>
      <View style={styles.quickAddGrid}>
        {QUICK_AMOUNTS.map((item) => (
          <TouchableOpacity
            key={item.ml}
            style={[styles.quickAddBtn, adding === item.ml && styles.quickAddBtnLoading]}
            onPress={() => addWater(item.ml)}
            disabled={adding !== null}
          >
            <View style={styles.quickAddIconWrapper}>
              <Plus size={16} color={Colors.blue} />
            </View>
            <Text style={styles.quickAddAmount}>{item.ml}ml</Text>
            <Text style={styles.quickAddLabel}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Custom Amount */}
      <TouchableOpacity
        style={styles.customAddBtn}
        onPress={() => Alert.prompt(
          'Custom Amount',
          'Enter water amount in ml',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Add',
              onPress: (text?: string) => {
                const ml = parseInt(text || '0', 10);
                if (ml > 0 && ml <= 5000) addWater(ml);
              },
            },
          ],
          'plain-text'
        )}
      >
        <Plus size={18} color={Colors.primary} />
        <Text style={styles.customAddText}>Add Custom Amount</Text>
      </TouchableOpacity>

      {/* Today's Log */}
      <Text style={styles.sectionTitle}>Water Log</Text>
      {entries.length === 0 ? (
        <View style={styles.emptyLog}>
          <Droplets size={40} color={Colors.textMuted} />
          <Text style={styles.emptyText}>No water logged</Text>
          <Text style={styles.emptySubtext}>Tap quick add buttons above to start tracking</Text>
        </View>
      ) : (
        <View style={styles.logList}>
          {entries.map((entry, index) => (
            <View
              key={entry.id}
              style={[
                styles.logItem,
                index === 0 && styles.logItemFirst,
                index === entries.length - 1 && styles.logItemLast,
              ]}
            >
              <View style={styles.logIcon}>
                <Droplets size={16} color={Colors.blue} />
              </View>
              <View style={styles.logInfo}>
                <Text style={styles.logAmount}>{entry.amount_ml}ml</Text>
                <Text style={styles.logTime}>{formatTime(entry.created_at)}</Text>
              </View>
              <TouchableOpacity
                style={styles.logDelete}
                onPress={() => confirmDelete(entry.id, entry.amount_ml)}
              >
                <Trash2 size={16} color={Colors.errorMuted} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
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
  // Progress Card
  progressCard: {
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  progressTitle: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  waterDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  waterAmountMain: {
    color: Colors.text,
    fontSize: 48,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  waterAmountUnit: {
    color: Colors.textSecondary,
    fontSize: FontSizes.xl,
    fontFamily: 'Inter-Medium',
    marginLeft: Spacing.xs,
  },
  progressBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  progressBarBg: {
    flex: 1,
    height: 16,
    backgroundColor: Colors.surfaceLight,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: BorderRadius.full,
    minWidth: 20,
  },
  progressPercent: {
    color: Colors.textSecondary,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    width: 40,
    textAlign: 'right',
  },
  goalStatus: {
    marginBottom: Spacing.md,
  },
  goalReached: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.successMuted,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  goalReachedText: {
    color: Colors.success,
    fontSize: FontSizes.md,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  goalRemaining: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  goalRemainingText: {
    color: Colors.textSecondary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Medium',
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceLight,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    color: Colors.text,
    fontSize: FontSizes.xl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  statLabel: {
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.xs,
  },
  // Quick Add
  sectionTitle: {
    color: Colors.text,
    fontSize: FontSizes.lg,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  quickAddGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  quickAddBtn: {
    width: '31%',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  quickAddBtnLoading: {
    opacity: 0.5,
  },
  quickAddIconWrapper: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.blueMuted,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2,
  },
  quickAddAmount: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  quickAddLabel: {
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    fontFamily: 'Inter-Regular',
  },
  customAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
  },
  customAddText: {
    color: Colors.primary,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  // Log list
  emptyLog: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
    gap: Spacing.sm,
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: FontSizes.lg,
    fontFamily: 'Inter-Medium',
  },
  emptySubtext: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
  },
  logList: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  logItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  logItemLast: {
    borderBottomWidth: 0,
  },
  logItemFirst: {},
  logIcon: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.blueMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logInfo: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  logAmount: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  logTime: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
  },
  logDelete: {
    padding: Spacing.sm,
  },
});
