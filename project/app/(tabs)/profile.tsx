import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useAuth } from '@/lib/auth';
import { Colors, Spacing, BorderRadius, FontSizes } from '@/lib/theme';
import { getProfile, updateProfile, createProfile } from '@/lib/database';
import {
  User,
  Ruler,
  Target,
  Flame,
  Droplets,
  Save,
  Check,
  Loader2,
  ChevronRight,
} from 'lucide-react-native';

const GENDER_OPTIONS = ['Male', 'Female', 'Other'];

interface ProfileForm {
  full_name: string;
  age: string;
  gender: string;
  height_cm: string;
  current_weight: string;
  goal_weight: string;
  daily_calorie_goal: string;
  daily_water_goal: string;
}

const DEFAULT_FORM: ProfileForm = {
  full_name: '',
  age: '',
  gender: '',
  height_cm: '',
  current_weight: '',
  goal_weight: '',
  daily_calorie_goal: '2000',
  daily_water_goal: '2500',
};

export default function ProfileScreen() {
  const { user } = useAuth();
  const [form, setForm] = useState<ProfileForm>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [genderIndex, setGenderIndex] = useState(-1);

  const loadProfile = useCallback(async () => {
    if (!user) return;
    try {
      const profile = await getProfile(user.uid);
      if (profile) {
        setForm({
          full_name: profile.full_name || '',
          age: profile.age ? String(profile.age) : '',
          gender: profile.gender || '',
          height_cm: profile.height_cm ? String(profile.height_cm) : '',
          current_weight: profile.current_weight ? String(profile.current_weight) : '',
          goal_weight: profile.goal_weight ? String(profile.goal_weight) : '',
          daily_calorie_goal: profile.daily_calorie_goal ? String(profile.daily_calorie_goal) : '2000',
          daily_water_goal: profile.daily_water_goal ? String(profile.daily_water_goal) : '2500',
        });
        const gi = GENDER_OPTIONS.indexOf(profile.gender || '');
        setGenderIndex(gi);
      } else if (user.displayName) {
        // Create profile if it doesn't exist yet
        await createProfile(user.uid, user.displayName);
        setForm({ ...DEFAULT_FORM, full_name: user.displayName });
      }
    } catch (e) {
      console.error('Load profile error:', e);
      setError('Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const updateField = (key: keyof ProfileForm, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const cycleGender = () => {
    const next = (genderIndex + 1) % GENDER_OPTIONS.length;
    setGenderIndex(next);
    updateField('gender', GENDER_OPTIONS[next]);
  };

  const save = async () => {
    if (!user) return;
    setSaving(true);
    setError(null);
    try {
      const updates: any = {
        full_name: form.full_name.trim(),
        age: form.age ? Number(form.age) : 0,
        gender: form.gender,
        height_cm: form.height_cm ? Number(form.height_cm) : 0,
        current_weight: form.current_weight ? Number(form.current_weight) : 0,
        goal_weight: form.goal_weight ? Number(form.goal_weight) : 0,
        daily_calorie_goal: form.daily_calorie_goal ? Number(form.daily_calorie_goal) : 2000,
        daily_water_goal: form.daily_water_goal ? Number(form.daily_water_goal) : 2500,
      };
      await updateProfile(user.uid, updates);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      console.error('Save profile error:', e);
      setError('Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = (key: keyof ProfileForm) => [
    styles.input,
    form[key] && styles.inputFilled,
  ];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Loader2 size={32} color={Colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.pageTitle}>Profile & Goals</Text>

        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Personal Info Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Personal Information</Text>

          <View style={styles.fieldGroup}>
            <View style={styles.fieldIconWrap}>
              <User size={18} color={Colors.primary} />
            </View>
            <View style={styles.fieldContent}>
              <Text style={styles.fieldLabel}>Full Name</Text>
              <TextInput
                style={inputStyle('full_name')}
                value={form.full_name}
                onChangeText={v => updateField('full_name', v)}
                placeholder="Enter your name"
                placeholderTextColor={Colors.textMuted}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.fieldIconWrap}>
              <User size={18} color={Colors.blue} />
            </View>
            <View style={styles.fieldContent}>
              <Text style={styles.fieldLabel}>Age</Text>
              <TextInput
                style={inputStyle('age')}
                value={form.age}
                onChangeText={v => updateField('age', v.replace(/[^0-9]/g, ''))}
                placeholder="Years"
                placeholderTextColor={Colors.textMuted}
                keyboardType="number-pad"
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.fieldIconWrap}>
              <User size={18} color={Colors.warning} />
            </View>
            <View style={styles.fieldContent}>
              <Text style={styles.fieldLabel}>Gender</Text>
              <TouchableOpacity style={styles.genderRow} onPress={cycleGender}>
                <Text style={[styles.genderText, !form.gender && styles.placeholderText]}>
                  {form.gender || 'Select gender'}
                </Text>
                <ChevronRight size={18} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Body Measurements Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Body Measurements</Text>

          <View style={styles.measureRow}>
            <View style={[styles.measureCard, { borderLeftColor: Colors.blue }]}>
              <View style={styles.measureHeader}>
                <Ruler size={16} color={Colors.blue} />
                <Text style={styles.measureLabel}>Height</Text>
              </View>
              <View style={styles.measureInputRow}>
                <TextInput
                  style={styles.measureInput}
                  value={form.height_cm}
                  onChangeText={v => updateField('height_cm', v.replace(/[^0-9.]/g, ''))}
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="decimal-pad"
                />
                <Text style={styles.measureUnit}>cm</Text>
              </View>
            </View>

            <View style={[styles.measureCard, { borderLeftColor: Colors.primary }]}>
              <View style={styles.measureHeader}>
                <User size={16} color={Colors.primary} />
                <Text style={styles.measureLabel}>Current</Text>
              </View>
              <View style={styles.measureInputRow}>
                <TextInput
                  style={styles.measureInput}
                  value={form.current_weight}
                  onChangeText={v => updateField('current_weight', v.replace(/[^0-9.]/g, ''))}
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="decimal-pad"
                />
                <Text style={styles.measureUnit}>kg</Text>
              </View>
            </View>

            <View style={[styles.measureCard, { borderLeftColor: Colors.success }]}>
              <View style={styles.measureHeader}>
                <Target size={16} color={Colors.success} />
                <Text style={styles.measureLabel}>Goal</Text>
              </View>
              <View style={styles.measureInputRow}>
                <TextInput
                  style={styles.measureInput}
                  value={form.goal_weight}
                  onChangeText={v => updateField('goal_weight', v.replace(/[^0-9.]/g, ''))}
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="decimal-pad"
                />
                <Text style={styles.measureUnit}>kg</Text>
              </View>
            </View>
          </View>

          {form.current_weight && form.goal_weight && (
            <View style={styles.progressPreview}>
              <Text style={styles.progressLabel}>
                {Number(form.current_weight) > Number(form.goal_weight) ? 'To lose' : 'To gain'}
              </Text>
              <Text style={styles.progressValue}>
                {Math.abs(Number(form.current_weight) - Number(form.goal_weight)).toFixed(1)} kg
              </Text>
            </View>
          )}
        </View>

        {/* Daily Goals Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily Goals</Text>

          <View style={styles.goalCard}>
            <View style={styles.goalLeft}>
              <View style={[styles.goalIconWrap, { backgroundColor: Colors.primaryMuted }]}>
                <Flame size={22} color={Colors.primary} />
              </View>
              <View style={styles.goalInfo}>
                <Text style={styles.goalTitle}>Calorie Goal</Text>
                <Text style={styles.goalSubtitle}>Daily target intake</Text>
              </View>
            </View>
            <View style={styles.goalInputWrap}>
              <TextInput
                style={styles.goalInput}
                value={form.daily_calorie_goal}
                onChangeText={v => updateField('daily_calorie_goal', v.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
              />
              <Text style={styles.goalUnit}>kcal</Text>
            </View>
          </View>

          <View style={styles.goalCard}>
            <View style={styles.goalLeft}>
              <View style={[styles.goalIconWrap, { backgroundColor: Colors.blueMuted }]}>
                <Droplets size={22} color={Colors.blue} />
              </View>
              <View style={styles.goalInfo}>
                <Text style={styles.goalTitle}>Water Goal</Text>
                <Text style={styles.goalSubtitle}>Daily target intake</Text>
              </View>
            </View>
            <View style={styles.goalInputWrap}>
              <TextInput
                style={styles.goalInput}
                value={form.daily_water_goal}
                onChangeText={v => updateField('daily_water_goal', v.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
              />
              <Text style={styles.goalUnit}>ml</Text>
            </View>
          </View>
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
          onPress={save}
          disabled={saving}
        >
          {saving ? (
            <Loader2 size={20} color={Colors.background} />
          ) : saved ? (
            <Check size={20} color={Colors.background} />
          ) : (
            <Save size={20} color={Colors.background} />
          )}
          <Text style={styles.saveBtnText}>
            {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Profile'}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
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
  errorBanner: {
    backgroundColor: Colors.errorMuted,
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  errorText: {
    color: Colors.error,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Regular',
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
    marginBottom: Spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  fieldGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.sm,
    gap: Spacing.md,
  },
  fieldIconWrap: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fieldContent: {
    flex: 1,
  },
  fieldLabel: {
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    fontFamily: 'Inter-Regular',
    marginBottom: 2,
  },
  input: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Regular',
    paddingVertical: 4,
  },
  inputFilled: {
    color: Colors.text,
  },
  genderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  genderText: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Regular',
    paddingVertical: 4,
  },
  placeholderText: {
    color: Colors.textMuted,
  },
  measureRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  measureCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    borderLeftWidth: 3,
  },
  measureHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  measureLabel: {
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    fontFamily: 'Inter-Medium',
  },
  measureInputRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.xs,
  },
  measureInput: {
    color: Colors.text,
    fontSize: FontSizes.xl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
    paddingVertical: 2,
    minWidth: 50,
  },
  measureUnit: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
  },
  progressPreview: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.surfaceLight,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.sm,
  },
  progressLabel: {
    color: Colors.textSecondary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Medium',
  },
  progressValue: {
    color: Colors.primary,
    fontSize: FontSizes.lg,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.sm,
  },
  goalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  goalIconWrap: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  goalInfo: {
    flex: 1,
  },
  goalTitle: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  goalSubtitle: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
  },
  goalInputWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.xs,
  },
  goalInput: {
    color: Colors.text,
    fontSize: FontSizes.xl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
    textAlign: 'right',
    minWidth: 60,
  },
  goalUnit: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.xl,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: Colors.background,
    fontSize: FontSizes.lg,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
});
