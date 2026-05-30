import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Platform,
} from 'react-native';
import { useAuth } from '@/lib/auth';
import { Colors, Spacing, BorderRadius, FontSizes } from '@/lib/theme';
import {
  Bell,
  BellOff,
  Droplets,
  UtensilsCrossed,
  Scale,
  Clock,
  ChevronRight,
  Check,
  AlertCircle,
  RefreshCw,
} from 'lucide-react-native';
import {
  requestNotificationPermissions,
  setupAllReminders,
  getScheduledReminders,
  getDefaultSettings,
  ReminderSettings,
} from '@/lib/notifications';

export default function SettingsScreen() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<ReminderSettings>(getDefaultSettings());
  const [hasPermission, setHasPermission] = useState(false);
  const [scheduledCount, setScheduledCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const checkPermissions = useCallback(async () => {
    const granted = await requestNotificationPermissions();
    setHasPermission(granted);

    const scheduled = await getScheduledReminders();
    setScheduledCount(scheduled.length);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    checkPermissions();
  }, [checkPermissions]);

  const requestPermissions = async () => {
    const granted = await requestNotificationPermissions();
    if (granted) {
      setHasPermission(true);
      // Setup reminders with current settings
      await setupAllReminders(settings);
      await checkPermissions();
    } else {
      Alert.alert(
        'Permission Required',
        'Please enable notifications in your device settings to receive reminders.',
        [{ text: 'OK' }]
      );
    }
  };

  const updateSettings = async (newSettings: ReminderSettings) => {
    setSettings(newSettings);
    if (hasPermission) {
      await setupAllReminders(newSettings);
      await checkPermissions();
    }
  };

  const toggleWaterReminder = async (enabled: boolean) => {
    const newSettings = { ...settings, waterReminderEnabled: enabled };
    await updateSettings(newSettings);
  };

  const toggleMealReminder = async (enabled: boolean) => {
    const newSettings = { ...settings, mealReminderEnabled: enabled };
    await updateSettings(newSettings);
  };

  const toggleWeightReminder = async (enabled: boolean) => {
    const newSettings = { ...settings, weightReminderEnabled: enabled };
    await updateSettings(newSettings);
  };

  const updateWaterInterval = async () => {
    const intervals = [1, 2, 3, 4];
    const currentIndex = intervals.indexOf(settings.waterReminderInterval);
    const nextIndex = (currentIndex + 1) % intervals.length;
    const newInterval = intervals[nextIndex];

    const newSettings = { ...settings, waterReminderInterval: newInterval };
    await updateSettings(newSettings);
  };

  const showTimePicker = (type: 'meal' | 'weight') => {
    const currentTime = type === 'meal' ? settings.mealReminderTime : settings.weightReminderTime;
    const [currentHour, currentMinute] = currentTime.split(':').map(Number);

    Alert.alert(
      `Set ${type === 'meal' ? 'Meal' : 'Weight'} Reminder Time`,
      'Select hour and minute',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Set Time',
          onPress: () => {
            // Simple time cycling
            const newHour = promptHour(currentHour);
            if (type === 'meal') {
              updateSettings({ ...settings, mealReminderTime: newHour });
            } else {
              updateSettings({ ...settings, weightReminderTime: newHour });
            }
          },
        },
      ]
    );
  };

  const promptHour = (current: number): string => {
    // Cycle through hours
    const newHour = current >= 23 ? 0 : current + 1;
    const formattedHour = newHour.toString().padStart(2, '0');
    return `${formattedHour}:00`;
  };

  const cycleMealTime = async () => {
    const [hour] = settings.mealReminderTime.split(':').map(Number);
    const newHour = hour >= 23 ? 0 : hour + 1;
    const newTime = `${newHour.toString().padStart(2, '0')}:00`;
    await updateSettings({ ...settings, mealReminderTime: newTime });
  };

  const cycleWeightTime = async () => {
    const [hour] = settings.weightReminderTime.split(':').map(Number);
    const newHour = hour >= 23 ? 0 : hour + 1;
    const newTime = `${newHour.toString().padStart(2, '0')}:00`;
    await updateSettings({ ...settings, weightReminderTime: newTime });
  };

  const formatTime = (time: string): string => {
    const [hour, minute] = time.split(':').map(Number);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minute.toString().padStart(2, '0')} ${ampm}`;
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <RefreshCw size={32} color={Colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={styles.pageTitle}>Reminders</Text>

      {/* Permission Status Card */}
      {!hasPermission ? (
        <TouchableOpacity style={styles.permissionCard} onPress={requestPermissions}>
          <View style={styles.permissionIconWrap}>
            <BellOff size={24} color={Colors.error} />
          </View>
          <View style={styles.permissionContent}>
            <Text style={styles.permissionTitle}>Notifications Disabled</Text>
            <Text style={styles.permissionSubtitle}>
              Enable notifications to receive reminders
            </Text>
          </View>
          <ChevronRight size={20} color={Colors.textMuted} />
        </TouchableOpacity>
      ) : (
        <View style={styles.activeCard}>
          <View style={styles.activeIconWrap}>
            <Bell size={20} color={Colors.success} />
          </View>
          <View style={styles.activeContent}>
            <Text style={styles.activeTitle}>Notifications Active</Text>
            <Text style={styles.activeSubtitle}>{scheduledCount} reminders scheduled</Text>
          </View>
        </View>
      )}

      {/* Water Reminders Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Water Reminders</Text>

        <View style={styles.reminderCard}>
          <View style={styles.reminderLeft}>
            <View style={[styles.reminderIconWrap, { backgroundColor: Colors.blueMuted }]}>
              <Droplets size={22} color={Colors.blue} />
            </View>
            <View style={styles.reminderInfo}>
              <Text style={styles.reminderTitle}>Water Intake</Text>
              <Text style={styles.reminderSubtitle}>
                Every {settings.waterReminderInterval} hours
              </Text>
            </View>
          </View>
          <Switch
            value={settings.waterReminderEnabled && hasPermission}
            onValueChange={toggleWaterReminder}
            trackColor={{ false: Colors.border, true: Colors.primary }}
            thumbColor={Colors.background}
            disabled={!hasPermission}
          />
        </View>

        {settings.waterReminderEnabled && hasPermission && (
          <TouchableOpacity style={styles.intervalCard} onPress={updateWaterInterval}>
            <Clock size={18} color={Colors.textSecondary} />
            <Text style={styles.intervalText}>Interval: Every {settings.waterReminderInterval} hour(s)</Text>
            <Text style={styles.intervalHint}>Tap to change</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Meal Reminders Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Meal Reminders</Text>

        <View style={styles.reminderCard}>
          <View style={styles.reminderLeft}>
            <View style={[styles.reminderIconWrap, { backgroundColor: Colors.primaryMuted }]}>
              <UtensilsCrossed size={22} color={Colors.primary} />
            </View>
            <View style={styles.reminderInfo}>
              <Text style={styles.reminderTitle}>Meal Logging</Text>
              <Text style={styles.reminderSubtitle}>
                Daily at {formatTime(settings.mealReminderTime)}
              </Text>
            </View>
          </View>
          <Switch
            value={settings.mealReminderEnabled && hasPermission}
            onValueChange={toggleMealReminder}
            trackColor={{ false: Colors.border, true: Colors.primary }}
            thumbColor={Colors.background}
            disabled={!hasPermission}
          />
        </View>

        {settings.mealReminderEnabled && hasPermission && (
          <TouchableOpacity style={styles.intervalCard} onPress={cycleMealTime}>
            <Clock size={18} color={Colors.textSecondary} />
            <Text style={styles.intervalText}>Time: {formatTime(settings.mealReminderTime)}</Text>
            <Text style={styles.intervalHint}>Tap to change</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Weight Reminders Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Weight Reminders</Text>

        <View style={styles.reminderCard}>
          <View style={styles.reminderLeft}>
            <View style={[styles.reminderIconWrap, { backgroundColor: Colors.warningMuted }]}>
              <Scale size={22} color={Colors.warning} />
            </View>
            <View style={styles.reminderInfo}>
              <Text style={styles.reminderTitle}>Daily Weight</Text>
              <Text style={styles.reminderSubtitle}>
                Daily at {formatTime(settings.weightReminderTime)}
              </Text>
            </View>
          </View>
          <Switch
            value={settings.weightReminderEnabled && hasPermission}
            onValueChange={toggleWeightReminder}
            trackColor={{ false: Colors.border, true: Colors.primary }}
            thumbColor={Colors.background}
            disabled={!hasPermission}
          />
        </View>

        {settings.weightReminderEnabled && hasPermission && (
          <TouchableOpacity style={styles.intervalCard} onPress={cycleWeightTime}>
            <Clock size={18} color={Colors.textSecondary} />
            <Text style={styles.intervalText}>Time: {formatTime(settings.weightReminderTime)}</Text>
            <Text style={styles.intervalHint}>Tap to change</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Info Card */}
      <View style={styles.infoCard}>
        <AlertCircle size={18} color={Colors.textMuted} />
        <Text style={styles.infoText}>
          Reminders repeat daily. Water reminders run from 8 AM to 10 PM based on your interval setting.
        </Text>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  permissionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.errorMuted,
    gap: Spacing.md,
  },
  permissionIconWrap: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.errorMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  permissionContent: {
    flex: 1,
  },
  permissionTitle: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  permissionSubtitle: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
  },
  activeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.successMuted,
    gap: Spacing.md,
  },
  activeIconWrap: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.successMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeContent: {
    flex: 1,
  },
  activeTitle: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  activeSubtitle: {
    color: Colors.success,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
  },
  section: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  reminderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  reminderIconWrap: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reminderInfo: {
    flex: 1,
  },
  reminderTitle: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  reminderSubtitle: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
  },
  intervalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceLight,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginTop: Spacing.sm,
    gap: Spacing.sm,
  },
  intervalText: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Medium',
    flex: 1,
  },
  intervalHint: {
    color: Colors.primary,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Medium',
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: Colors.border,
  },
  infoText: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
    flex: 1,
    lineHeight: 18,
  },
});
