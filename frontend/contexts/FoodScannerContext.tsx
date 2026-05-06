import { useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import createContextHook from '@nkzw/create-context-hook';
import { Product, HistoryItem, OpenFoodFactsResponse, CustomRecipe } from '../types/product';
import localFoods from '../data/localFoods';
import { UserProfile, TrackedFood, DailyCalorieTracking, MacroGoals, AddTrackedFoodOptions, LastAmountPreset } from '../types/profile';
import { calculateCalorieGoals, nutritionForTrackedEntry } from '../utils/calorieCalculation';
import { z } from 'zod';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const HISTORY_KEY = '@food_scanner_history';
const FAVORITES_KEY = '@food_scanner_favorites';
const COMPARISON_KEY = '@food_scanner_comparison';
const PROFILE_KEY = '@food_scanner_profile';
const TRACKED_FOODS_KEY = '@food_scanner_tracked_foods';
const LAST_AMOUNTS_KEY = '@food_scanner_last_amounts';
const RECIPES_KEY = '@food_scanner_recipes';
const MAX_HISTORY_ITEMS = 20;
const MAX_COMPARISON_ITEMS = 3;

const ProfileSchema = z
  .object({
    name: z.string(),
    age: z.number(),
    height: z.number(),
    weight: z.number(),
    gender: z.union([z.literal('male'), z.literal('female')]),
    activityLevel: z.union([
      z.literal('sedentary'),
      z.literal('light'),
      z.literal('moderate'),
      z.literal('active'),
      z.literal('very_active'),
    ]),
    proteinGoal: z.number().optional(),
  })
  .nullable();

const TrackedFoodImportSchema = z.object({
  id: z.string(),
  product: z.object({
    code: z.string(),
    product_name: z.string(),
    image_url: z.string().optional(),
    nutriments: z.record(z.string(), z.number().optional()),
  }),
  amount: z.number(),
  servingSize: z.number().optional(),
  volumeMl: z.number().optional(),
  meal: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).optional(),
  unit: z.enum(['g', 'ml', 'piece', 'cup']).optional(),
  amountRaw: z.number().optional(),
  date: z.string(),
  timestamp: z.number(),
});

const BackupSchema = z.object({
  version: z.union([z.literal(1), z.literal(2)]),
  exportedAt: z.string(),
  profile: ProfileSchema,
  trackedFoods: z.array(TrackedFoodImportSchema),
});

type BackupData = z.infer<typeof BackupSchema>;

const LastAmountPresetSchema = z.object({
  unit: z.enum(['g', 'ml', 'piece', 'cup']),
  raw: z.number(),
  grams: z.number(),
  volumeMl: z.number().optional(),
});

const LastAmountsSchema = z.record(z.string(), LastAmountPresetSchema);

function csvEscape(value: unknown): string {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export const [FoodScannerProvider, useFoodScanner] = createContextHook(() => {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [favorites, setFavorites] = useState<Product[]>([]);
  const [comparison, setComparison] = useState<Product[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [trackedFoods, setTrackedFoods] = useState<TrackedFood[]>([]);
  const [lastAmounts, setLastAmounts] = useState<Record<string, LastAmountPreset>>({});
  const [recipes, setRecipes] = useState<CustomRecipe[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const localFoodMap = useMemo(() => {
    const map = new Map<string, Product>();
    localFoods.forEach((item) => {
      map.set(item.code.toLowerCase(), item);
      map.set(item.product_name.toLowerCase(), item);
    });
    return map;
  }, [localFoods]);

  const fuzzyScore = useCallback((query: string, text: string): number => {
    const q = query.trim().toLowerCase();
    const t = text.trim().toLowerCase();
    if (!q || !t) return 0;
    if (t.includes(q)) return 100;

    // Simple token overlap + prefix bonus (fast + good enough for suggestions)
    const qTokens = q.split(/\s+/).filter(Boolean);
    const tTokens = t.split(/\s+/).filter(Boolean);
    let score = 0;
    for (const qt of qTokens) {
      if (tTokens.some((tt) => tt === qt)) score += 25;
      else if (tTokens.some((tt) => tt.startsWith(qt))) score += 18;
      else if (t.includes(qt)) score += 10;
    }
    return Math.min(90, score);
  }, []);

  const searchLocalFoods = useCallback((query: string): Product[] => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];

    return localFoods
      .map((food) => {
        const haystack = [
          food.product_name,
          food.brands,
          food.categories,
          food.labels,
        ]
          .filter(Boolean)
          .join(' ');

        const score = fuzzyScore(normalized, haystack);
        return { food, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.food.product_name.localeCompare(b.food.product_name);
      })
      .slice(0, 20)
      .map((x) => x.food);
  }, [fuzzyScore]);

  const searchOpenFoodFacts = useCallback(async (query: string, pageSize: number = 10): Promise<Product[]> => {
    const q = query.trim();
    if (q.length < 2) return [];

    try {
      const url = new URL('https://world.openfoodfacts.org/cgi/search.pl');
      url.searchParams.set('search_terms', q);
      url.searchParams.set('search_simple', '1');
      url.searchParams.set('action', 'process');
      url.searchParams.set('json', '1');
      url.searchParams.set('page_size', String(pageSize));

      const response = await fetch(url.toString());
      if (!response.ok) return [];

      const data = (await response.json()) as { products?: any[] };
      const products = Array.isArray(data.products) ? data.products : [];

      return products
        .map((p) => {
          const code = String(p.code ?? '').trim();
          if (!code) return null;
          const product: Product = {
            id: code,
            code,
            product_name: p.product_name || p.product_name_en || 'Unknown Product',
            brands: p.brands,
            image_url: p.image_url,
            image_small_url: p.image_small_url,
            nutriments: p.nutriments || {},
            ingredients_text: p.ingredients_text,
            allergens: p.allergens,
            categories: p.categories,
            labels: p.labels,
            quantity: p.quantity,
            serving_size: p.serving_size,
            nutriscore_grade: p.nutriscore_grade,
            nova_group: p.nova_group,
            ecoscore_grade: p.ecoscore_grade,
          };
          return product;
        })
        .filter((p): p is Product => Boolean(p));
    } catch (e) {
      console.error('Error searching OpenFoodFacts:', e);
      return [];
    }
  }, []);

  useEffect(() => {
    loadStoredData();
  }, []);

  const loadStoredData = async () => {
    try {
      const [historyData, favoritesData, comparisonData, profileData, trackedFoodsData, lastAmt, recipesData] = await Promise.all([
        AsyncStorage.getItem(HISTORY_KEY),
        AsyncStorage.getItem(FAVORITES_KEY),
        AsyncStorage.getItem(COMPARISON_KEY),
        AsyncStorage.getItem(PROFILE_KEY),
        AsyncStorage.getItem(TRACKED_FOODS_KEY),
        AsyncStorage.getItem(LAST_AMOUNTS_KEY),
        AsyncStorage.getItem(RECIPES_KEY),
      ]);

      if (historyData) setHistory(JSON.parse(historyData));
      if (favoritesData) setFavorites(JSON.parse(favoritesData));
      if (comparisonData) setComparison(JSON.parse(comparisonData));
      if (profileData) setProfile(JSON.parse(profileData));
      if (trackedFoodsData) setTrackedFoods(JSON.parse(trackedFoodsData));
      if (recipesData) setRecipes(JSON.parse(recipesData));
      if (lastAmt) {
        const parsed = LastAmountsSchema.safeParse(JSON.parse(lastAmt));
        if (parsed.success) setLastAmounts(parsed.data);
      }
    } catch (error) {
      console.error('Error loading stored data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const addToHistory = useCallback(async (product: Product) => {
    setHistory((prevHistory) => {
      const newHistory = [
        { product, timestamp: Date.now() },
        ...prevHistory.filter((item) => item.product.code !== product.code),
      ].slice(0, MAX_HISTORY_ITEMS);

      AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(newHistory)).catch((error) => {
        console.error('Error saving history:', error);
      });

      return newHistory;
    });
  }, []);

  const fetchProduct = useCallback(async (barcode: string): Promise<Product | null> => {
    try {
      const trimmedCode = barcode.trim();

      if (!trimmedCode) {
        return null;
      }

      const localProduct = localFoodMap.get(trimmedCode.toLowerCase());
      if (localProduct) {
        await addToHistory(localProduct);
        return localProduct;
      }

      if (!/^\d+$/.test(trimmedCode)) {
        return null;
      }

      console.log('Fetching product:', trimmedCode);
      const response = await fetch(
        `https://world.openfoodfacts.org/api/v0/product/${trimmedCode}.json`
      );
      const data = (await response.json()) as OpenFoodFactsResponse;

      if (data.status === 1 && data.product) {
        const raw = data.product;
        const product: Product = {
          id: raw.code || barcode,
          code: raw.code || barcode,
          product_name: raw.product_name || 'Unknown Product',
          brands: raw.brands,
          image_url: raw.image_url,
          image_small_url: raw.image_small_url,
          nutriments: raw.nutriments || {},
          ingredients_text: raw.ingredients_text,
          allergens: raw.allergens,
          categories: raw.categories,
          labels: raw.labels,
          quantity: raw.quantity,
          serving_size: raw.serving_size,
          nutriscore_grade: raw.nutriscore_grade,
          nova_group: raw.nova_group,
          ecoscore_grade: raw.ecoscore_grade,
          additives_tags: raw.additives_tags,
        };

        await addToHistory(product);
        return product;
      }

      return null;
    } catch (error) {
      console.error('Error fetching product:', error);
      return null;
    }
  }, [addToHistory, localFoodMap]);

  const clearHistory = useCallback(async () => {
    try {
      setHistory([]);
      await AsyncStorage.removeItem(HISTORY_KEY);
    } catch (error) {
      console.error('Error clearing history:', error);
    }
  }, []);

  const toggleFavorite = useCallback(async (product: Product) => {
    setFavorites((prevFavorites) => {
      const isFavorite = prevFavorites.some((fav) => fav.code === product.code);
      const newFavorites = isFavorite
        ? prevFavorites.filter((fav) => fav.code !== product.code)
        : [...prevFavorites, product];

      AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(newFavorites)).catch((error) => {
        console.error('Error saving favorites:', error);
      });

      return newFavorites;
    });
  }, []);

  const isFavorite = useCallback(
    (productCode: string): boolean => {
      return favorites.some((fav) => fav.code === productCode);
    },
    [favorites]
  );

  const addToComparison = useCallback(async (product: Product): Promise<boolean> => {
    let success = false;
    setComparison((prevComparison) => {
      if (prevComparison.length >= MAX_COMPARISON_ITEMS) {
        console.log('Maximum comparison items reached');
        return prevComparison;
      }

      if (prevComparison.some((item) => item.code === product.code)) {
        console.log('Product already in comparison');
        return prevComparison;
      }

      const newComparison = [...prevComparison, product];
      success = true;

      AsyncStorage.setItem(COMPARISON_KEY, JSON.stringify(newComparison)).catch((error) => {
        console.error('Error saving comparison:', error);
      });

      return newComparison;
    });

    return success;
  }, []);

  const removeFromComparison = useCallback(async (productCode: string) => {
    setComparison((prevComparison) => {
      const newComparison = prevComparison.filter((item) => item.code !== productCode);

      AsyncStorage.setItem(COMPARISON_KEY, JSON.stringify(newComparison)).catch((error) => {
        console.error('Error saving comparison:', error);
      });

      return newComparison;
    });
  }, []);

  const clearComparison = useCallback(async () => {
    try {
      setComparison([]);
      await AsyncStorage.removeItem(COMPARISON_KEY);
    } catch (error) {
      console.error('Error clearing comparison:', error);
    }
  }, []);

  const isInComparison = useCallback(
    (productCode: string): boolean => {
      return comparison.some((item) => item.code === productCode);
    },
    [comparison]
  );

  const saveProfile = useCallback(async (userProfile: UserProfile) => {
    try {
      setProfile(userProfile);
      await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(userProfile));
    } catch (error) {
      console.error('Error saving profile:', error);
    }
  }, []);

  const getCalorieGoals = useCallback(() => {
    if (!profile) return null;
    return calculateCalorieGoals(profile);
  }, [profile]);

  const getMacroGoals = useCallback((): MacroGoals | null => {
    if (!profile) return null;
    
    const calorieGoals = calculateCalorieGoals(profile);
    const totalCalories = calorieGoals.maintenance;
    
    // If protein goal is set, use it; otherwise default to 1.5 g/kg bodyweight
    const proteinGoal = profile.proteinGoal || Math.round(profile.weight * 1.5);
    
    // Calculate remaining calories after protein (protein provides 4 cal/g)
    const proteinCalories = proteinGoal * 4;
    
    let carbsGoal: number;
    let fatGoal: number;
    
    // Adjust carbs/fat to fit remaining calories. If remaining goes negative (very high
    // protein vs calories), clamp remaining to 0 to avoid negative macros.
    const remainingAfterProtein = Math.max(0, totalCalories - proteinCalories);
    // Distribute remaining: 60% carbs, 40% fat (of remaining calories)
    carbsGoal = Math.round((remainingAfterProtein * 0.60) / 4);
    fatGoal = Math.round((remainingAfterProtein * 0.40) / 9);
    
    return {
      protein: proteinGoal,
      carbs: carbsGoal,
      fat: fatGoal,
    };
  }, [profile]);

  const addTrackedFood = useCallback(async (product: Product, amountGrams: number, options?: AddTrackedFoodOptions) => {
    const today = new Date().toISOString().split('T')[0];
    const trackedFood: TrackedFood = {
      id: `${product.code}-${Date.now()}`,
      product: {
        code: product.code,
        product_name: product.product_name,
        image_url: product.image_url,
        nutriments: product.nutriments,
      },
      amount: amountGrams,
      servingSize: options?.servingSize,
      volumeMl: options?.volumeMl,
      meal: options?.meal,
      unit: options?.unit,
      amountRaw: options?.amountRaw,
      date: today,
      timestamp: Date.now(),
    };

    const preset: LastAmountPreset | undefined =
      options?.unit && options.amountRaw !== undefined
        ? {
            unit: options.unit,
            raw: options.amountRaw,
            grams: amountGrams,
            volumeMl: options.volumeMl,
          }
        : undefined;

    setLastAmounts((prev) => {
      const next = preset ? { ...prev, [product.code]: preset } : prev;
      if (preset) {
        AsyncStorage.setItem(LAST_AMOUNTS_KEY, JSON.stringify(next)).catch((e) => console.error(e));
      }
      return next;
    });

    setTrackedFoods((prev) => {
      const newFoods = [...prev, trackedFood];
      AsyncStorage.setItem(TRACKED_FOODS_KEY, JSON.stringify(newFoods)).catch((error) => {
        console.error('Error saving tracked foods:', error);
      });
      return newFoods;
    });
  }, []);

  const getLastAmountForProduct = useCallback(
    (code: string): LastAmountPreset | null => lastAmounts[code] ?? null,
    [lastAmounts]
  );

  const addRecipe = useCallback(async (recipe: Omit<CustomRecipe, 'id' | 'createdAt'>) => {
    const nextRecipe: CustomRecipe = {
      ...recipe,
      id: `recipe-${Date.now()}`,
      createdAt: Date.now(),
    };
    setRecipes((prev) => {
      const next = [nextRecipe, ...prev];
      AsyncStorage.setItem(RECIPES_KEY, JSON.stringify(next)).catch(console.error);
      return next;
    });
  }, []);

  const removeRecipe = useCallback(async (recipeId: string) => {
    setRecipes((prev) => {
      const next = prev.filter((r) => r.id !== recipeId);
      AsyncStorage.setItem(RECIPES_KEY, JSON.stringify(next)).catch(console.error);
      return next;
    });
  }, []);

  const addRecipeToTracking = useCallback(
    async (recipe: CustomRecipe, options?: { servings?: number; meal?: 'breakfast' | 'lunch' | 'dinner' | 'snack' }) => {
      const servings = Math.max(0.1, options?.servings ?? 1);
      const grams = recipe.servingGrams * servings;
      const factor = recipe.servingGrams > 0 ? 100 / recipe.servingGrams : 1;
      const product: Product = {
        id: recipe.id,
        code: recipe.id,
        product_name: `${recipe.name} (Custom Recipe)`,
        nutriments: {
          'energy-kcal_100g': recipe.calories * factor,
          proteins_100g: recipe.proteinG * factor,
          carbohydrates_100g: recipe.carbsG * factor,
          fat_100g: recipe.fatG * factor,
        },
      };

      await addTrackedFood(product, grams, {
        meal: options?.meal ?? 'snack',
        unit: 'g',
        amountRaw: Number(grams.toFixed(0)),
      });
    },
    [addTrackedFood]
  );

  const removeTrackedFood = useCallback(async (foodId: string) => {
    setTrackedFoods((prev) => {
      const newFoods = prev.filter((food) => food.id !== foodId);
      AsyncStorage.setItem(TRACKED_FOODS_KEY, JSON.stringify(newFoods)).catch((error) => {
        console.error('Error saving tracked foods:', error);
      });
      return newFoods;
    });
  }, []);

  const getDailyTracking = useCallback((date: string): DailyCalorieTracking => {
    const dayFoods = trackedFoods.filter((food) => food.date === date);
    const totals = dayFoods.reduce(
      (acc, food) => {
        const nutrition = nutritionForTrackedEntry(food.product.nutriments, food.amount, food.volumeMl);
        return {
          totalCalories: acc.totalCalories + nutrition.calories,
          totalFat: acc.totalFat + nutrition.fat,
          totalCarbs: acc.totalCarbs + nutrition.carbs,
          totalProtein: acc.totalProtein + nutrition.protein,
        };
      },
      { totalCalories: 0, totalFat: 0, totalCarbs: 0, totalProtein: 0 }
    );

    return {
      date,
      foods: dayFoods,
      ...totals,
    };
  }, [trackedFoods]);

  const getTodayTracking = useCallback((): DailyCalorieTracking => {
    const today = new Date().toISOString().split('T')[0];
    return getDailyTracking(today);
  }, [getDailyTracking]);

  const getTrackedDates = useCallback((): string[] => {
    return Array.from(new Set(trackedFoods.map((f) => f.date))).sort();
  }, [trackedFoods]);

  const exportBackupJson = useCallback((): string => {
    const backup: BackupData = {
      version: 2,
      exportedAt: new Date().toISOString(),
      profile,
      trackedFoods,
    };
    return JSON.stringify(backup, null, 2);
  }, [profile, trackedFoods]);

  const exportBackupCsv = useCallback((): string => {
    const header = [
      'date',
      'timestamp',
      'meal',
      'unit',
      'amount_raw',
      'volume_ml',
      'amount_g',
      'code',
      'product_name',
      'calories_kcal',
      'protein_g',
      'carbs_g',
      'fat_g',
    ];
    const rows = trackedFoods.map((tf) => {
      const n = nutritionForTrackedEntry(tf.product.nutriments, tf.amount, tf.volumeMl);
      return [
        tf.date,
        tf.timestamp,
        tf.meal ?? '',
        tf.unit ?? '',
        tf.amountRaw ?? '',
        tf.volumeMl ?? '',
        tf.amount,
        tf.product.code,
        tf.product.product_name,
        Math.round(n.calories),
        Number(n.protein.toFixed(1)),
        Number(n.carbs.toFixed(1)),
        Number(n.fat.toFixed(1)),
      ].map(csvEscape);
    });
    const lines = [header.map(csvEscape).join(','), ...rows.map((r) => r.join(','))];
    return '\uFEFF' + lines.join('\r\n');
  }, [trackedFoods]);

  const exportTrackedCsvFile = useCallback(async (): Promise<{ ok: true; uri: string } | { ok: false; error: string }> => {
    try {
      const csv = exportBackupCsv();
      const safeDate = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filename = `food-scanner-tracked-${safeDate}.csv`;
      const base = FileSystem.cacheDirectory;
      if (!base) {
        return { ok: false, error: 'File system not available on this platform' };
      }
      const path = `${base}${filename}`;
      await FileSystem.writeAsStringAsync(path, csv, { encoding: FileSystem.EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(path, { mimeType: 'text/csv', dialogTitle: 'Export tracked foods (CSV)' });
      }
      return { ok: true, uri: path };
    } catch (e) {
      console.error(e);
      return { ok: false, error: 'Could not create or share CSV file' };
    }
  }, [exportBackupCsv]);

  const importBackupJson = useCallback(async (json: string): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      const parsed = BackupSchema.safeParse(JSON.parse(json));
      if (!parsed.success) {
        return { ok: false, error: 'Invalid backup format' };
      }

      const data = parsed.data;
      setProfile(data.profile as UserProfile | null);
      setTrackedFoods(data.trackedFoods as TrackedFood[]);

      await Promise.all([
        AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(data.profile)),
        AsyncStorage.setItem(TRACKED_FOODS_KEY, JSON.stringify(data.trackedFoods)),
      ]);

      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not import (invalid JSON or corrupted data)' };
    }
  }, []);

  return useMemo(() => ({
    history,
    favorites,
    comparison,
    profile,
    trackedFoods,
    recipes,
    isLoading,
    fetchProduct,
    addToHistory,
    clearHistory,
    toggleFavorite,
    isFavorite,
    addToComparison,
    removeFromComparison,
    clearComparison,
    isInComparison,
    saveProfile,
    getCalorieGoals,
    getMacroGoals,
    addTrackedFood,
    removeTrackedFood,
    addRecipe,
    removeRecipe,
    addRecipeToTracking,
    getDailyTracking,
    getTodayTracking,
    getTrackedDates,
    localFoods,
    searchLocalFoods,
    searchOpenFoodFacts,
    exportBackupJson,
    exportBackupCsv,
    exportTrackedCsvFile,
    importBackupJson,
    getLastAmountForProduct,
  }), [history, favorites, comparison, profile, trackedFoods, recipes, isLoading, fetchProduct, addToHistory, clearHistory, toggleFavorite, isFavorite, addToComparison, removeFromComparison, clearComparison, isInComparison, saveProfile, getCalorieGoals, getMacroGoals, addTrackedFood, removeTrackedFood, addRecipe, removeRecipe, addRecipeToTracking, getDailyTracking, getTodayTracking, getTrackedDates, searchLocalFoods, searchOpenFoodFacts, exportBackupJson, exportBackupCsv, exportTrackedCsvFile, importBackupJson, getLastAmountForProduct]);
});
