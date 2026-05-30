import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors, Spacing, BorderRadius, FontSizes } from '@/lib/theme';
import { Droplets, Lock, Trophy } from 'lucide-react-native';

const LEVELS = [
  { level: 1, requiredMl: 300, label: 'Level 1', subtitle: 'Drink 300ml' },
  { level: 2, requiredMl: 300, label: 'Level 2', subtitle: 'Drink 300ml' },
  { level: 3, requiredMl: 300, label: 'Level 3', subtitle: 'Drink 300ml' },
];

interface HydrationQuestProps {
  totalMl: number;
  onDrink: (ml: number) => void;
  adding: number | null;
}

export default function HydrationQuest({ totalMl, onDrink, adding }: HydrationQuestProps) {
  const cumulativeMl = LEVELS.map((_, i) =>
    LEVELS.slice(0, i + 1).reduce((s, l) => s + l.requiredMl, 0)
  );

  const completedLevels = LEVELS.filter((_, i) => totalMl >= cumulativeMl[i]).length;
  const allComplete = completedLevels === LEVELS.length;
  const currentLevelIndex = completedLevels;
  const nextLevelMl = currentLevelIndex < LEVELS.length ? cumulativeMl[currentLevelIndex] : cumulativeMl[cumulativeMl.length - 1];
  const currentLevelProgress = currentLevelIndex < LEVELS.length
    ? Math.min(
        (totalMl - (currentLevelIndex > 0 ? cumulativeMl[currentLevelIndex - 1] : 0)) /
          LEVELS[currentLevelIndex].requiredMl,
        1
      )
    : 1;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Trophy size={20} color={Colors.warning} />
        <Text style={styles.headerTitle}>Hydration Quest</Text>
      </View>

      <View style={styles.levelsContainer}>
        {LEVELS.map((lvl, i) => {
          const isCompleted = i < completedLevels;
          const isCurrent = i === currentLevelIndex && !allComplete;
          const isLocked = i > currentLevelIndex && !allComplete;
          const prevCumulative = i > 0 ? cumulativeMl[i - 1] : 0;
          const levelMl = Math.max(0, Math.min(totalMl - prevCumulative, lvl.requiredMl));
          const progress = isCompleted ? 1 : isCurrent ? currentLevelProgress : 0;

          return (
            <View
              key={lvl.level}
              style={[
                styles.levelCard,
                isCompleted && styles.levelCardCompleted,
                isCurrent && styles.levelCardCurrent,
                isLocked && styles.levelCardLocked,
              ]}
            >
              <View style={styles.levelTop}>
                <View style={styles.levelInfo}>
                  <View style={styles.levelLabelRow}>
                    <View
                      style={[
                        styles.levelBadge,
                        isCompleted && styles.levelBadgeCompleted,
                        isCurrent && styles.levelBadgeCurrent,
                        isLocked && styles.levelBadgeLocked,
                      ]}
                    >
                      {isCompleted ? (
                        <Droplets size={14} color={Colors.background} />
                      ) : isLocked ? (
                        <Lock size={14} color={Colors.textMuted} />
                      ) : (
                        <Text style={styles.levelBadgeText}>{lvl.level}</Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.levelLabel,
                        isCompleted && styles.levelLabelCompleted,
                        isLocked && styles.levelLabelLocked,
                      ]}
                    >
                      {lvl.label}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.levelSubtitle,
                      isCompleted && styles.levelSubtitleCompleted,
                      isLocked && styles.levelSubtitleLocked,
                    ]}
                  >
                    {isCompleted ? 'Completed!' : lvl.subtitle}
                  </Text>
                </View>

                {isCurrent && (
                  <TouchableOpacity
                    style={[styles.drinkBtn, adding !== null && styles.drinkBtnDisabled]}
                    onPress={() => onDrink(lvl.requiredMl)}
                    disabled={adding !== null}
                  >
                    <Droplets size={16} color={Colors.background} />
                    <Text style={styles.drinkBtnText}>Drink</Text>
                  </TouchableOpacity>
                )}

                {isCompleted && (
                  <View style={styles.checkWrap}>
                    <Text style={styles.checkEmoji}>&#10003;</Text>
                  </View>
                )}
              </View>

              {/* Progress bar */}
              {(isCurrent || isCompleted) && (
                <View style={styles.levelProgressRow}>
                  <View style={styles.levelProgressBg}>
                    <View
                      style={[
                        styles.levelProgressFill,
                        {
                          width: `${progress * 100}%`,
                          backgroundColor: isCompleted ? Colors.success : Colors.blue,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.levelProgressText}>
                    {levelMl}/{lvl.requiredMl}ml
                  </Text>
                </View>
              )}
            </View>
          );
        })}
      </View>

      {allComplete && (
        <View style={styles.completeBanner}>
          <Trophy size={18} color={Colors.warning} />
          <Text style={styles.completeText}>Quest Complete! You've earned today's hydration badge.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  headerTitle: {
    color: Colors.text,
    fontSize: FontSizes.lg,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  levelsContainer: {
    gap: Spacing.sm,
  },
  levelCard: {
    backgroundColor: Colors.surfaceLight,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  levelCardCompleted: {
    borderColor: Colors.success,
    backgroundColor: 'rgba(0, 230, 118, 0.05)',
  },
  levelCardCurrent: {
    borderColor: Colors.blue,
    backgroundColor: 'rgba(68, 138, 255, 0.05)',
  },
  levelCardLocked: {
    opacity: 0.5,
  },
  levelTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  levelInfo: {
    flex: 1,
  },
  levelLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  levelBadge: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  levelBadgeCompleted: {
    backgroundColor: Colors.success,
    borderColor: Colors.success,
  },
  levelBadgeCurrent: {
    backgroundColor: Colors.blue,
    borderColor: Colors.blue,
  },
  levelBadgeLocked: {
    backgroundColor: Colors.surfaceLight,
    borderColor: Colors.border,
  },
  levelBadgeText: {
    color: Colors.text,
    fontSize: FontSizes.sm,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  levelLabel: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  levelLabelCompleted: {
    color: Colors.success,
  },
  levelLabelLocked: {
    color: Colors.textMuted,
  },
  levelSubtitle: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
  },
  levelSubtitleCompleted: {
    color: Colors.success,
  },
  levelSubtitleLocked: {
    color: Colors.textMuted,
  },
  drinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.blue,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  drinkBtnDisabled: {
    opacity: 0.5,
  },
  drinkBtnText: {
    color: Colors.background,
    fontSize: FontSizes.md,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  checkWrap: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.successMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkEmoji: {
    color: Colors.success,
    fontSize: 16,
    fontWeight: '700',
  },
  levelProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  levelProgressBg: {
    flex: 1,
    height: 6,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
  },
  levelProgressFill: {
    height: '100%',
    borderRadius: BorderRadius.full,
  },
  levelProgressText: {
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    fontFamily: 'Inter-Medium',
    width: 70,
    textAlign: 'right',
  },
  completeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(255, 215, 64, 0.1)',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 64, 0.3)',
  },
  completeText: {
    color: Colors.warning,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-SemiBold',
    flex: 1,
  },
});
