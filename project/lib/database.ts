import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  getDocs,
  addDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';

// --- Types ---
interface ProfileData {
  id: string;
  full_name: string;
  age: number;
  gender: string;
  height_cm: number;
  current_weight: number;
  goal_weight: number;
  daily_calorie_goal: number;
  daily_water_goal: number;
  created_at: any;
  updated_at: any;
}

interface WeightEntryData {
  id: string;
  user_id: string;
  date: string;
  weight: number;
  created_at: any;
}

interface MealData {
  id: string;
  user_id: string;
  photo_url: string;
  food_type: string;
  description: string;
  estimated_calories: number;
  meal_type: string;
  date: string;
  created_at: any;
}

interface WaterEntryData {
  id: string;
  user_id: string;
  date: string;
  amount_ml: number;
  created_at: any;
}

// --- Profiles ---
export async function getProfile(userId: string): Promise<ProfileData | null> {
  const snap = await getDoc(doc(db, 'profiles', userId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as ProfileData;
}

export async function createProfile(userId: string, fullName: string) {
  await setDoc(doc(db, 'profiles', userId), {
    full_name: fullName,
    age: 0,
    gender: '',
    height_cm: 0,
    current_weight: 0,
    goal_weight: 0,
    daily_calorie_goal: 2000,
    daily_water_goal: 2500,
    created_at: Timestamp.now(),
    updated_at: Timestamp.now(),
  });
}

export async function updateProfile(userId: string, updates: {
  full_name?: string;
  age?: number;
  gender?: string;
  height_cm?: number;
  current_weight?: number;
  goal_weight?: number;
  daily_calorie_goal?: number;
  daily_water_goal?: number;
}) {
  await updateDoc(doc(db, 'profiles', userId), {
    ...updates,
    updated_at: Timestamp.now(),
  });
}

// --- Weight Entries ---
function weightDocId(userId: string, date: string) {
  return `${userId}_${date}`;
}

export async function getWeightEntries(userId: string, days: number = 30): Promise<WeightEntryData[]> {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  const startDateStr = startDate.toISOString().split('T')[0];
  const q = query(
    collection(db, 'weight_entries'),
    where('user_id', '==', userId),
    orderBy('date', 'asc'),
  );
  const snap = await getDocs(q);
  const all = snap.docs.map((d) => ({ id: d.id, ...d.data() } as WeightEntryData));
  return all.filter((e) => e.date >= startDateStr);
}

export async function getWeightForDate(userId: string, date: string): Promise<WeightEntryData | null> {
  const snap = await getDoc(doc(db, 'weight_entries', weightDocId(userId, date)));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as WeightEntryData;
}

export async function upsertWeightEntry(userId: string, date: string, weight: number) {
  const docId = weightDocId(userId, date);
  const existing = await getDoc(doc(db, 'weight_entries', docId));
  const data = {
    user_id: userId,
    date,
    weight,
    updated_at: Timestamp.now(),
    ...(existing.exists() ? {} : { created_at: Timestamp.now() }),
  };
  await setDoc(doc(db, 'weight_entries', docId), data, { merge: true });
  return { id: docId, user_id: userId, date, weight };
}

// --- Meals ---
export async function getMealsForDate(userId: string, date: string): Promise<MealData[]> {
  const q = query(
    collection(db, 'meals'),
    where('user_id', '==', userId),
    where('date', '==', date),
  );
  const snap = await getDocs(q);
  const meals = snap.docs.map((d) => ({ id: d.id, ...d.data() } as MealData));
  // Sort by created_at in JavaScript (avoids composite index)
  meals.sort((a, b) => {
    const ta = a.created_at?.toMillis?.() || 0;
    const tb = b.created_at?.toMillis?.() || 0;
    return ta - tb;
  });
  return meals;
}

export async function getRecentMeals(userId: string, limitCount: number = 20): Promise<MealData[]> {
  const q = query(
    collection(db, 'meals'),
    where('user_id', '==', userId),
    limit(limitCount * 3), // Fetch more to filter/sort in-memory
  );
  const snap = await getDocs(q);
  const meals = snap.docs.map((d) => ({ id: d.id, ...d.data() } as MealData));
  // Sort by date descending in JavaScript (avoids composite index)
  meals.sort((a, b) => b.date.localeCompare(a.date));
  return meals.slice(0, limitCount);
}

export async function addMeal(entry: {
  user_id: string;
  photo_url: string;
  food_type: string;
  description: string;
  estimated_calories: number;
  meal_type: string;
  date: string;
}) {
  const ref = await addDoc(collection(db, 'meals'), {
    ...entry,
    created_at: Timestamp.now(),
  });
  return { id: ref.id, ...entry };
}

export async function deleteMeal(mealId: string) {
  await deleteDoc(doc(db, 'meals', mealId));
}

// --- Water Entries ---
export async function getWaterForDate(userId: string, date: string): Promise<WaterEntryData[]> {
  const q = query(
    collection(db, 'water_entries'),
    where('user_id', '==', userId),
    where('date', '==', date),
  );
  const snap = await getDocs(q);
  const entries = snap.docs.map((d) => ({ id: d.id, ...d.data() } as WaterEntryData));
  // Sort by created_at in JavaScript (avoids composite index)
  entries.sort((a, b) => {
    const ta = a.created_at?.toMillis?.() || 0;
    const tb = b.created_at?.toMillis?.() || 0;
    return ta - tb;
  });
  return entries;
}

export async function addWaterEntry(userId: string, date: string, amountMl: number) {
  const ref = await addDoc(collection(db, 'water_entries'), {
    user_id: userId,
    date,
    amount_ml: amountMl,
    created_at: Timestamp.now(),
  });
  return { id: ref.id, user_id: userId, date, amount_ml: amountMl };
}

export async function deleteWaterEntry(entryId: string) {
  await deleteDoc(doc(db, 'water_entries', entryId));
}

// --- Dashboard Aggregates ---
export async function getDailyCalories(userId: string, date: string) {
  const meals = await getMealsForDate(userId, date);
  return meals.reduce((sum, m) => sum + (m.estimated_calories || 0), 0);
}

export async function getDailyWater(userId: string, date: string) {
  const entries = await getWaterForDate(userId, date);
  return entries.reduce((sum, e) => sum + (e.amount_ml || 0), 0);
}

export async function getCalorieHistory(userId: string, days: number = 7) {
  const result: { date: string; calories: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const meals = await getMealsForDate(userId, dateStr);
    result.push({ date: dateStr, calories: meals.reduce((s, m) => s + (m.estimated_calories || 0), 0) });
  }
  return result;
}

export async function getWeightHistory(userId: string, days: number = 30) {
  return getWeightEntries(userId, days);
}
