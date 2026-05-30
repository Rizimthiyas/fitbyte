import { Platform } from 'react-native';
import { Colors } from './theme';

// Lazy-load expo-notifications to avoid crashes if the native module is unavailable
let Notifications: any = null;

async function loadNotifications(): Promise<any> {
  if (Notifications !== null) return Notifications;
  try {
    const mod = await import('expo-notifications');
    Notifications = mod;

    // Configure notification handler
    if (Notifications.setNotificationHandler) {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });
    }
    return Notifications;
  } catch (e) {
    console.warn('expo-notifications module not available:', e);
    Notifications = false; // Mark as unavailable so we don't retry
    return null;
  }
}

function isNotificationsAvailable(): boolean {
  return Notifications !== null && Notifications !== false;
}

export interface ReminderSettings {
  waterReminderEnabled: boolean;
  waterReminderInterval: number; // hours
  mealReminderEnabled: boolean;
  mealReminderTime: string; // HH:MM format
  weightReminderEnabled: boolean;
  weightReminderTime: string; // HH:MM format
}

const DEFAULT_SETTINGS: ReminderSettings = {
  waterReminderEnabled: true,
  waterReminderInterval: 2,
  mealReminderEnabled: true,
  mealReminderTime: '12:00',
  weightReminderEnabled: true,
  weightReminderTime: '08:00',
};

const NOTIFICATION_IDS = {
  WATER_PREFIX: 'water-reminder',
  MEAL: 'meal-reminder',
  WEIGHT: 'weight-reminder',
};

// Permission status values as plain strings (avoids referencing undefined enum)
const PERMISSION_GRANTED = 'granted';
const PERMISSION_DENIED = 'denied';
const PERMISSION_UNDETERMINED = 'undetermined';

function getPermissionStatus(permissions: any): string {
  if (!permissions) return PERMISSION_DENIED;
  // PermissionResponse has a `status` string field and a `granted` boolean
  if (typeof permissions.status === 'string') return permissions.status;
  if (permissions.granted === true) return PERMISSION_GRANTED;
  if (permissions.canAskAgain === true) return PERMISSION_UNDETERMINED;
  return PERMISSION_DENIED;
}

export async function requestNotificationPermissions(): Promise<boolean> {
  try {
    const mod = await loadNotifications();
    if (!mod) {
      console.log('Notifications module not available');
      return false;
    }

    // Web platform: notifications API may not be supported
    if (Platform.OS === 'web') {
      if (typeof Notification === 'undefined') {
        console.log('Web Notifications API not available');
        return false;
      }
      if (Notification.permission === 'granted') return true;
      if (Notification.permission === 'denied') return false;
      const result = await Notification.requestPermission();
      return result === 'granted';
    }

    // Native platforms: use expo-notifications
    const currentPermissions = await mod.getPermissionsAsync();
    const status = getPermissionStatus(currentPermissions);

    if (status === PERMISSION_GRANTED) {
      // Already granted, set up Android channel
      if (Platform.OS === 'android' && mod.setNotificationChannelAsync) {
        await mod.setNotificationChannelAsync('reminders', {
          name: 'Reminders',
          importance: mod.AndroidImportance?.HIGH ?? 4,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: Colors.primary,
        });
      }
      return true;
    }

    // Request if we can
    if (status === PERMISSION_DENIED) {
      console.log('Notification permissions denied');
      return false;
    }

    // Status is undetermined — request
    const newPermissions = await mod.requestPermissionsAsync();
    const newStatus = getPermissionStatus(newPermissions);

    if (newStatus === PERMISSION_GRANTED) {
      if (Platform.OS === 'android' && mod.setNotificationChannelAsync) {
        await mod.setNotificationChannelAsync('reminders', {
          name: 'Reminders',
          importance: mod.AndroidImportance?.HIGH ?? 4,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: Colors.primary,
        });
      }
      return true;
    }

    return false;
  } catch (error) {
    console.warn('Error requesting notification permissions:', error);
    return false;
  }
}

export async function cancelAllReminders(): Promise<void> {
  try {
    const mod = await loadNotifications();
    if (!mod?.cancelAllScheduledNotificationsAsync) return;
    await mod.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.warn('Error cancelling reminders:', error);
  }
}

export async function scheduleWaterReminder(intervalHours: number): Promise<string | null> {
  try {
    const mod = await loadNotifications();
    if (!mod?.scheduleNotificationAsync) return null;

    // Cancel existing water reminders
    const scheduled = await mod.getAllScheduledNotificationsAsync();
    for (const notif of scheduled) {
      if (notif.identifier?.startsWith(NOTIFICATION_IDS.WATER_PREFIX)) {
        await mod.cancelScheduledNotificationAsync(notif.identifier);
      }
    }

    // Schedule new water reminders from 8 AM to 10 PM
    const startHour = 8;
    const endHour = 22;
    const remindersPerDay = Math.floor((endHour - startHour) / intervalHours);
    const triggerType = mod.SchedulableTriggerInputTypes?.DAILY ?? 'daily';

    for (let i = 0; i < remindersPerDay; i++) {
      const hour = startHour + i * intervalHours;
      await mod.scheduleNotificationAsync({
        content: {
          title: 'Time to Drink Water!',
          body: 'Stay hydrated! Log your water intake.',
          sound: true,
          priority: mod.AndroidNotificationPriority?.HIGH ?? 2,
        },
        trigger: {
          type: triggerType,
          hour,
          minute: 0,
        },
        identifier: `${NOTIFICATION_IDS.WATER_PREFIX}-${hour}`,
      });
    }

    return `${NOTIFICATION_IDS.WATER_PREFIX}-scheduled`;
  } catch (error) {
    console.warn('Error scheduling water reminder:', error);
    return null;
  }
}

export async function scheduleMealReminder(time: string): Promise<string | null> {
  try {
    const mod = await loadNotifications();
    if (!mod?.scheduleNotificationAsync) return null;

    await mod.cancelScheduledNotificationAsync(NOTIFICATION_IDS.MEAL);

    const [hour, minute] = time.split(':').map(Number);
    const triggerType = mod.SchedulableTriggerInputTypes?.DAILY ?? 'daily';

    await mod.scheduleNotificationAsync({
      content: {
        title: 'Meal Time!',
        body: "Don't forget to log your meal.",
        sound: true,
        priority: mod.AndroidNotificationPriority?.HIGH ?? 2,
      },
      trigger: {
        type: triggerType,
        hour,
        minute,
      },
      identifier: NOTIFICATION_IDS.MEAL,
    });

    return NOTIFICATION_IDS.MEAL;
  } catch (error) {
    console.warn('Error scheduling meal reminder:', error);
    return null;
  }
}

export async function scheduleWeightReminder(time: string): Promise<string | null> {
  try {
    const mod = await loadNotifications();
    if (!mod?.scheduleNotificationAsync) return null;

    await mod.cancelScheduledNotificationAsync(NOTIFICATION_IDS.WEIGHT);

    const [hour, minute] = time.split(':').map(Number);
    const triggerType = mod.SchedulableTriggerInputTypes?.DAILY ?? 'daily';

    await mod.scheduleNotificationAsync({
      content: {
        title: 'Daily Weight Check',
        body: 'Time to log your weight for today.',
        sound: true,
        priority: mod.AndroidNotificationPriority?.HIGH ?? 2,
      },
      trigger: {
        type: triggerType,
        hour,
        minute,
      },
      identifier: NOTIFICATION_IDS.WEIGHT,
    });

    return NOTIFICATION_IDS.WEIGHT;
  } catch (error) {
    console.warn('Error scheduling weight reminder:', error);
    return null;
  }
}

export async function setupAllReminders(settings: ReminderSettings): Promise<void> {
  try {
    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) {
      console.log('No notification permissions, skipping reminder setup');
      return;
    }

    await cancelAllReminders();

    if (settings.waterReminderEnabled) {
      await scheduleWaterReminder(settings.waterReminderInterval);
    }
    if (settings.mealReminderEnabled) {
      await scheduleMealReminder(settings.mealReminderTime);
    }
    if (settings.weightReminderEnabled) {
      await scheduleWeightReminder(settings.weightReminderTime);
    }
  } catch (error) {
    console.warn('Error setting up reminders:', error);
  }
}

export async function getScheduledReminders(): Promise<any[]> {
  try {
    const mod = await loadNotifications();
    if (!mod?.getAllScheduledNotificationsAsync) return [];
    return await mod.getAllScheduledNotificationsAsync();
  } catch (error) {
    console.warn('Error getting scheduled reminders:', error);
    return [];
  }
}

export function getDefaultSettings(): ReminderSettings {
  return { ...DEFAULT_SETTINGS };
}

export function addNotificationReceivedListener(
  callback: (notification: any) => void
): any {
  try {
    if (Notifications && Notifications.addNotificationReceivedListener) {
      return Notifications.addNotificationReceivedListener(callback);
    }
  } catch (error) {
    console.warn('Error adding notification listener:', error);
  }
  return { remove: () => {} };
}

export function addNotificationResponseReceivedListener(
  callback: (response: any) => void
): any {
  try {
    if (Notifications && Notifications.addNotificationResponseReceivedListener) {
      return Notifications.addNotificationResponseReceivedListener(callback);
    }
  } catch (error) {
    console.warn('Error adding notification response listener:', error);
  }
  return { remove: () => {} };
}
