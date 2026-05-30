import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { Colors, Spacing, BorderRadius, FontSizes } from '@/lib/theme';
import { getMealsForDate, addMeal, deleteMeal, getProfile } from '@/lib/database';
import {
  UtensilsCrossed,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Coffee,
  Cookie,
  X,
  Loader2,
  Camera,
  Image as ImageIcon,
  Sparkles,
  Home,
  Building2,
  Check,
  Edit3,
} from 'lucide-react-native';
import { Timestamp } from 'firebase/firestore';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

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

const MEAL_TYPES = [
  { value: 'breakfast', label: 'Breakfast', icon: Coffee },
  { value: 'lunch', label: 'Lunch', icon: UtensilsCrossed },
  { value: 'dinner', label: 'Dinner', icon: UtensilsCrossed },
  { value: 'snack', label: 'Snack', icon: Cookie },
];

export default function MealsScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(getToday());
  const [meals, setMeals] = useState<any[]>([]);
  const [calorieGoal, setCalorieGoal] = useState(2000);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEstimateModal, setShowEstimateModal] = useState(false);

  // Manual form state
  const [mealName, setMealName] = useState('');
  const [calories, setCalories] = useState('');
  const [mealType, setMealType] = useState('lunch');
  const [saving, setSaving] = useState(false);

  // AI estimation state
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [foodType, setFoodType] = useState<'home' | 'hotel'>('home');
  const [isEstimating, setIsEstimating] = useState(false);
  const [estimateResult, setEstimateResult] = useState<any>(null);
  const [editingCalories, setEditingCalories] = useState(false);
  const [adjustedCalories, setAdjustedCalories] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [mealData, profile] = await Promise.all([
        getMealsForDate(user.uid, selectedDate),
        getProfile(user.uid),
      ]);
      setMeals(mealData || []);
      if (profile) setCalorieGoal(profile.daily_calorie_goal || 2000);
    } catch (e) {
      console.error('Load meals error:', e);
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

  const changeDate = (delta: number) => {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() + delta);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const resetManualForm = () => {
    setMealName('');
    setCalories('');
    setMealType('lunch');
  };

  const resetEstimateForm = () => {
    setSelectedImage(null);
    setFoodType('home');
    setEstimateResult(null);
    setEditingCalories(false);
    setAdjustedCalories('');
  };

  const openAddModal = () => {
    resetManualForm();
    setShowAddModal(true);
  };

  const openEstimateModal = () => {
    resetEstimateForm();
    setShowEstimateModal(true);
  };

  const pickImage = async (useCamera: boolean) => {
    try {
      let result;
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Required', 'Camera permission is needed to take photos');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.8,
          base64: true,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Required', 'Photo library permission is needed');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.8,
          base64: true,
        });
      }

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          setSelectedImage(`data:image/jpeg;base64,${asset.base64}`);
        } else {
          Alert.alert('Error', 'Could not process image');
        }
      }
    } catch (e) {
      console.error('Image picker error:', e);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const estimateCalories = async () => {
    if (!selectedImage || !SUPABASE_URL || !SUPABASE_ANON_KEY) return;

    setIsEstimating(true);
    setEstimateResult(null);

    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/estimate-calories`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          image: selectedImage,
          foodType,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Estimation failed');
      }

      setEstimateResult(data);
      setAdjustedCalories(String(data.calories));
    } catch (e: any) {
      console.error('Estimate error:', e);
      Alert.alert('Estimation Failed', e.message || 'Could not estimate calories');
    }
    setIsEstimating(false);
  };

  const saveEstimatedMeal = async () => {
    if (!user || !estimateResult) return;

    const cal = parseInt(adjustedCalories, 10);
    if (isNaN(cal) || cal <= 0 || cal > 5000) {
      Alert.alert('Error', 'Please enter valid calories (1-5000)');
      return;
    }

    setSaving(true);
    try {
      await addMeal({
        user_id: user.uid,
        photo_url: '',
        food_type: foodType,
        description: estimateResult.description || 'Estimated meal',
        estimated_calories: cal,
        meal_type: estimateResult.mealType || 'lunch',
        date: selectedDate,
      });
      setShowEstimateModal(false);
      resetEstimateForm();
      await loadData();
    } catch (e) {
      console.error('Save estimated meal error:', e);
      Alert.alert('Error', 'Failed to save meal');
    }
    setSaving(false);
  };

  const saveManualMeal = async () => {
    if (!user) return;
    if (!mealName.trim()) {
      Alert.alert('Error', 'Please enter a meal name');
      return;
    }
    const cal = parseInt(calories, 10);
    if (isNaN(cal) || cal <= 0 || cal > 5000) {
      Alert.alert('Error', 'Please enter valid calories (1-5000)');
      return;
    }

    setSaving(true);
    try {
      await addMeal({
        user_id: user.uid,
        photo_url: '',
        food_type: 'home',
        description: mealName.trim(),
        estimated_calories: cal,
        meal_type: mealType,
        date: selectedDate,
      });
      setShowAddModal(false);
      resetManualForm();
      await loadData();
    } catch (e) {
      console.error('Save meal error:', e);
      Alert.alert('Error', 'Failed to save meal');
    }
    setSaving(false);
  };

  const confirmDelete = (mealId: string, mealDesc: string) => {
    Alert.alert(
      'Delete Meal',
      `Remove "${mealDesc}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMeal(mealId);
              await loadData();
            } catch (e) {
              console.error('Delete meal error:', e);
            }
          },
        },
      ]
    );
  };

  const totalCalories = meals.reduce((sum, m) => sum + (m.estimated_calories || 0), 0);
  const remaining = Math.max(0, calorieGoal - totalCalories);
  const progress = calorieGoal > 0 ? Math.min(totalCalories / calorieGoal, 1) : 0;

  const mealsByType = MEAL_TYPES.reduce((acc, mt) => {
    acc[mt.value] = meals.filter((m) => m.meal_type === mt.value);
    return acc;
  }, {} as Record<string, any[]>);

  return (
    <View style={styles.container}>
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

      {/* Calorie Summary Card */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryMain}>
            <Flame size={24} color={Colors.primary} />
            <Text style={styles.summaryValue}>{totalCalories}</Text>
            <Text style={styles.summaryLabel}>/ {calorieGoal} kcal</Text>
          </View>
          <View style={styles.actionButtons}>
            <TouchableOpacity style={styles.estimateBtn} onPress={openEstimateModal}>
              <Sparkles size={16} color={Colors.background} />
              <Text style={styles.estimateBtnText}>AI</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.addBtn} onPress={openAddModal}>
              <Plus size={18} color={Colors.background} />
              <Text style={styles.addBtnText}>Add</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.progressBarContainer}>
          <View style={styles.progressBarBg}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${progress * 100}%`,
                  backgroundColor: progress >= 1 ? Colors.success : Colors.primary,
                },
              ]}
            />
          </View>
          <Text style={styles.progressPercent}>{Math.round(progress * 100)}%</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{meals.length}</Text>
            <Text style={styles.statLabel}>meals</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{remaining}</Text>
            <Text style={styles.statLabel}>kcal left</Text>
          </View>
        </View>
      </View>

      {/* Meals List */}
      <ScrollView
        style={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {meals.length === 0 ? (
          <View style={styles.empty}>
            <UtensilsCrossed size={48} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No meals logged</Text>
            <Text style={styles.emptySubtext}>Use AI or add manually</Text>
            <View style={styles.emptyButtons}>
              <TouchableOpacity style={styles.emptyAiBtn} onPress={openEstimateModal}>
                <Sparkles size={16} color={Colors.primary} />
                <Text style={styles.emptyAiBtnText}>Estimate with AI</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.emptyManualBtn} onPress={openAddModal}>
                <Plus size={16} color={Colors.text} />
                <Text style={styles.emptyManualBtnText}>Add Manually</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          MEAL_TYPES.map((mt) => {
            const typeMeals = mealsByType[mt.value] || [];
            if (typeMeals.length === 0) return null;
            const IconComponent = mt.icon;
            const typeCals = typeMeals.reduce((s, m) => s + (m.estimated_calories || 0), 0);
            return (
              <View key={mt.value} style={styles.mealTypeSection}>
                <View style={styles.mealTypeHeader}>
                  <IconComponent size={18} color={Colors.textSecondary} />
                  <Text style={styles.mealTypeTitle}>{mt.label}</Text>
                  <Text style={styles.mealTypeCals}>{typeCals} kcal</Text>
                </View>
                {typeMeals.map((meal) => (
                  <View key={meal.id} style={styles.mealItem}>
                    <View style={styles.mealContent}>
                      <Text style={styles.mealName}>{meal.description || 'Unnamed meal'}</Text>
                      <Text style={styles.mealTime}>{formatTime(meal.created_at)}</Text>
                    </View>
                    <View style={styles.mealRight}>
                      <Text style={styles.mealCalories}>{meal.estimated_calories} kcal</Text>
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => confirmDelete(meal.id, meal.description || 'this meal')}
                      >
                        <Trash2 size={16} color={Colors.errorMuted} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            );
          })
        )}
        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Manual Add Modal */}
      <Modal visible={showAddModal} animationType="slide" presentationStyle="pageSheet">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalContainer}
        >
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowAddModal(false)}>
              <X size={24} color={Colors.text} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Add Meal</Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
            <Text style={styles.fieldLabel}>Meal Type</Text>
            <View style={styles.mealTypeGrid}>
              {MEAL_TYPES.map((mt) => {
                const IconComponent = mt.icon;
                return (
                  <TouchableOpacity
                    key={mt.value}
                    style={[styles.mealTypeBtn, mealType === mt.value && styles.mealTypeBtnActive]}
                    onPress={() => setMealType(mt.value)}
                  >
                    <IconComponent size={20} color={mealType === mt.value ? Colors.primary : Colors.textSecondary} />
                    <Text style={[styles.mealTypeBtnText, mealType === mt.value && styles.mealTypeBtnTextActive]}>
                      {mt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>What did you eat?</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g., Grilled chicken salad"
              placeholderTextColor={Colors.textMuted}
              value={mealName}
              onChangeText={setMealName}
              maxLength={100}
            />

            <Text style={styles.fieldLabel}>Calories</Text>
            <View style={styles.caloriesRow}>
              <TextInput
                style={styles.caloriesInput}
                placeholder="0"
                placeholderTextColor={Colors.textMuted}
                value={calories}
                onChangeText={setCalories}
                keyboardType="number-pad"
                maxLength={5}
              />
              <Text style={styles.caloriesUnit}>kcal</Text>
            </View>

            <Text style={styles.quickCalLabel}>Quick add</Text>
            <View style={styles.quickCalRow}>
              {[100, 200, 300, 400, 500].map((cal) => (
                <TouchableOpacity
                  key={cal}
                  style={styles.quickCalBtn}
                  onPress={() => setCalories(String(cal))}
                >
                  <Text style={styles.quickCalBtnText}>{cal}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
              onPress={saveManualMeal}
              disabled={saving}
            >
              {saving ? <Loader2 size={20} color={Colors.background} /> : <Text style={styles.saveBtnText}>Save Meal</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* AI Estimate Modal */}
      <Modal visible={showEstimateModal} animationType="slide" presentationStyle="pageSheet">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalContainer}
        >
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowEstimateModal(false)}>
              <X size={24} color={Colors.text} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>AI Calorie Estimate</Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
            {/* Image Picker */}
            {!selectedImage && (
              <View style={styles.imagePickerSection}>
                <Text style={styles.fieldLabel}>Upload Meal Photo</Text>
                <View style={styles.imagePickerButtons}>
                  <TouchableOpacity style={styles.imagePickerBtn} onPress={() => pickImage(true)}>
                    <View style={styles.imagePickerIconWrap}>
                      <Camera size={28} color={Colors.primary} />
                    </View>
                    <Text style={styles.imagePickerLabel}>Camera</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.imagePickerBtn} onPress={() => pickImage(false)}>
                    <View style={styles.imagePickerIconWrap}>
                      <ImageIcon size={28} color={Colors.primary} />
                    </View>
                    <Text style={styles.imagePickerLabel}>Gallery</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Selected Image Preview */}
            {selectedImage && (
              <View style={styles.imagePreviewSection}>
                <Image source={{ uri: selectedImage }} style={styles.previewImage} resizeMode="cover" />
                <TouchableOpacity style={styles.changeImageBtn} onPress={() => setSelectedImage(null)}>
                  <Text style={styles.changeImageBtnText}>Change Image</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Food Type Selection */}
            {selectedImage && !estimateResult && (
              <View style={styles.foodTypeSection}>
                <Text style={styles.fieldLabel}>Is this home food or hotel food?</Text>
                <View style={styles.foodTypeButtons}>
                  <TouchableOpacity
                    style={[styles.foodTypeBtn, foodType === 'home' && styles.foodTypeBtnActive]}
                    onPress={() => setFoodType('home')}
                  >
                    <Home size={24} color={foodType === 'home' ? Colors.background : Colors.textSecondary} />
                    <Text style={[styles.foodTypeBtnText, foodType === 'home' && styles.foodTypeBtnTextActive]}>
                      Home
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.foodTypeBtn, foodType === 'hotel' && styles.foodTypeBtnActive]}
                    onPress={() => setFoodType('hotel')}
                  >
                    <Building2 size={24} color={foodType === 'hotel' ? Colors.background : Colors.textSecondary} />
                    <Text style={[styles.foodTypeBtnText, foodType === 'hotel' && styles.foodTypeBtnTextActive]}>
                      Hotel
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[styles.estimateButton, isEstimating && styles.estimateButtonDisabled]}
                  onPress={estimateCalories}
                  disabled={isEstimating}
                >
                  {isEstimating ? (
                    <ActivityIndicator color={Colors.background} />
                  ) : (
                    <>
                      <Sparkles size={20} color={Colors.background} />
                      <Text style={styles.estimateButtonText}>Estimate Calories</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* Estimation Result */}
            {estimateResult && (
              <View style={styles.resultSection}>
                <View style={styles.resultHeader}>
                  <Sparkles size={24} color={Colors.success} />
                  <Text style={styles.resultTitle}>Estimated Meal</Text>
                </View>

                <View style={styles.resultCard}>
                  <Text style={styles.resultDescription}>{estimateResult.description}</Text>

                  <View style={styles.resultCaloriesRow}>
                    <Flame size={24} color={Colors.primary} />
                    <Text style={styles.resultCaloriesValue}>{estimateResult.calories}</Text>
                    <Text style={styles.resultCaloriesUnit}>kcal</Text>
                  </View>

                  <Text style={styles.resultPortion}>{estimateResult.portion}</Text>

                  <View style={styles.resultMeta}>
                    <Text style={styles.resultMetaText}>
                      {estimateResult.isHomeCooked ? 'Home Cooked' : 'Restaurant/Hotel Food'}
                    </Text>
                    <Text style={styles.resultConfidence}>
                      Confidence: {Math.round(estimateResult.confidence * 100)}%
                    </Text>
                  </View>
                </View>

                {/* Adjust Calories */}
                <View style={styles.adjustSection}>
                  <View style={styles.adjustHeader}>
                    <Text style={styles.adjustLabel}>Adjust if needed:</Text>
                    <TouchableOpacity onPress={() => setEditingCalories(!editingCalories)}>
                      <Edit3 size={16} color={Colors.primary} />
                    </TouchableOpacity>
                  </View>

                  {editingCalories ? (
                    <TextInput
                      style={styles.adjustInput}
                      value={adjustedCalories}
                      onChangeText={setAdjustedCalories}
                      keyboardType="number-pad"
                      maxLength={5}
                      selectTextOnFocus
                    />
                  ) : (
                    <View style={styles.adjustDisplay}>
                      <Text style={styles.adjustValue}>{adjustedCalories}</Text>
                      <Text style={styles.adjustUnit}>kcal</Text>
                    </View>
                  )}
                </View>

                {estimateResult.tip && (
                  <View style={styles.tipCard}>
                    <Text style={styles.tipText}>{estimateResult.tip}</Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
                  onPress={saveEstimatedMeal}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color={Colors.background} />
                  ) : (
                    <>
                      <Check size={20} color={Colors.background} />
                      <Text style={styles.saveBtnText}>Save to Log</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity style={styles.retryBtn} onPress={resetEstimateForm}>
                  <Text style={styles.retryBtnText}>Try Another Photo</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  // Date Selector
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
  // Summary Card
  summaryCard: {
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  summaryMain: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.xs,
  },
  summaryValue: {
    color: Colors.text,
    fontSize: FontSizes.xxl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  summaryLabel: {
    color: Colors.textSecondary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Regular',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  estimateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  estimateBtnText: {
    color: Colors.background,
    fontSize: FontSizes.sm,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  addBtnText: {
    color: Colors.background,
    fontSize: FontSizes.md,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  progressBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  progressBarBg: {
    flex: 1,
    height: 12,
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
  // List
  list: {
    flex: 1,
    marginTop: Spacing.md,
  },
  empty: {
    alignItems: 'center',
    paddingTop: Spacing.xxl,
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
    marginBottom: Spacing.md,
  },
  emptyButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  emptyAiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  emptyAiBtnText: {
    color: Colors.primary,
    fontSize: FontSizes.md,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  emptyManualBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  emptyManualBtnText: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  mealTypeSection: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  mealTypeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  mealTypeTitle: {
    color: Colors.textSecondary,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    flex: 1,
  },
  mealTypeCals: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Medium',
  },
  mealItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mealContent: {
    flex: 1,
    gap: 2,
  },
  mealName: {
    color: Colors.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  mealTime: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
  },
  mealRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  mealCalories: {
    color: Colors.primary,
    fontSize: FontSizes.md,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  deleteBtn: {
    padding: Spacing.xs,
  },
  // Modal
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  modalTitle: {
    color: Colors.text,
    fontSize: FontSizes.xl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  modalBody: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
  },
  fieldLabel: {
    color: Colors.textSecondary,
    fontSize: FontSizes.md,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  mealTypeGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  mealTypeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
  },
  mealTypeBtnActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryMuted,
  },
  mealTypeBtnText: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Medium',
  },
  mealTypeBtnTextActive: {
    color: Colors.primary,
  },
  textInput: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    color: Colors.text,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Regular',
  },
  caloriesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  caloriesInput: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    color: Colors.text,
    fontSize: FontSizes.xl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
    textAlign: 'center',
  },
  caloriesUnit: {
    color: Colors.textSecondary,
    fontSize: FontSizes.lg,
    fontFamily: 'Inter-Medium',
  },
  quickCalLabel: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  quickCalRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  quickCalBtn: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  quickCalBtnText: {
    color: Colors.text,
    fontSize: FontSizes.sm,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  modalFooter: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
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
  // AI Estimate Modal Styles
  imagePickerSection: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  imagePickerButtons: {
    flexDirection: 'row',
    gap: Spacing.lg,
    marginTop: Spacing.lg,
  },
  imagePickerBtn: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  imagePickerIconWrap: {
    width: 80,
    height: 80,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imagePickerLabel: {
    color: Colors.textSecondary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Medium',
  },
  imagePreviewSection: {
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  previewImage: {
    width: '100%',
    height: 250,
    borderRadius: BorderRadius.lg,
  },
  changeImageBtn: {
    marginTop: Spacing.sm,
    padding: Spacing.sm,
  },
  changeImageBtnText: {
    color: Colors.primary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-SemiBold',
  },
  foodTypeSection: {
    marginTop: Spacing.lg,
  },
  foodTypeButtons: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  foodTypeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  foodTypeBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  foodTypeBtnText: {
    color: Colors.textSecondary,
    fontSize: FontSizes.lg,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  foodTypeBtnTextActive: {
    color: Colors.background,
  },
  estimateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginTop: Spacing.lg,
  },
  estimateButtonDisabled: {
    opacity: 0.6,
  },
  estimateButtonText: {
    color: Colors.background,
    fontSize: FontSizes.lg,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  resultSection: {
    marginTop: Spacing.md,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  resultTitle: {
    color: Colors.text,
    fontSize: FontSizes.xl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  resultCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  resultDescription: {
    color: Colors.text,
    fontSize: FontSizes.lg,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: Spacing.md,
  },
  resultCaloriesRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  resultCaloriesValue: {
    color: Colors.primary,
    fontSize: 48,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  resultCaloriesUnit: {
    color: Colors.textSecondary,
    fontSize: FontSizes.xl,
    fontFamily: 'Inter-Medium',
  },
  resultPortion: {
    color: Colors.textMuted,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Regular',
    marginBottom: Spacing.md,
  },
  resultMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  resultMetaText: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Medium',
  },
  resultConfidence: {
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
  },
  adjustSection: {
    marginTop: Spacing.lg,
  },
  adjustHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  adjustLabel: {
    color: Colors.textSecondary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-Medium',
  },
  adjustInput: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    color: Colors.text,
    fontSize: FontSizes.xl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
    textAlign: 'center',
  },
  adjustDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  adjustValue: {
    color: Colors.text,
    fontSize: FontSizes.xxl,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  adjustUnit: {
    color: Colors.textSecondary,
    fontSize: FontSizes.lg,
    fontFamily: 'Inter-Medium',
  },
  tipCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: Colors.warning,
  },
  tipText: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
    fontFamily: 'Inter-Regular',
    fontStyle: 'italic',
  },
  retryBtn: {
    alignItems: 'center',
    padding: Spacing.md,
    marginTop: Spacing.sm,
  },
  retryBtnText: {
    color: Colors.primary,
    fontSize: FontSizes.md,
    fontFamily: 'Inter-SemiBold',
  },
});
