export interface UserProfile {
  name: string;
  age: number;
  height: number; // in cm
  weight: number; // in kg
  gender: 'male' | 'female';
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  proteinGoal?: number; // in grams
  allergies?: string[];
  deficiencies?: string[];
  diseases?: string[];
}

export interface MacroGoals {
  protein: number; // in grams
  carbs: number; // in grams
  fat: number; // in grams
}

export interface CalorieGoals {
  bmr: number; // Basal Metabolic Rate
  tdee: number; // Total Daily Energy Expenditure
  maintenance: number; // Maintenance calories (same as TDEE)
  weightLoss: number; // 500 cal deficit
  weightGain: number; // 500 cal surplus
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type TrackUnit = 'g' | 'ml' | 'piece' | 'cup';

/** Extra fields when logging food from the product screen. */
export type AddTrackedFoodOptions = {
  servingSize?: number;
  meal?: MealType;
  unit?: TrackUnit;
  amountRaw?: number;
  volumeMl?: number;
};

export type LastAmountPreset = {
  unit: TrackUnit;
  raw: number;
  grams: number;
  volumeMl?: number;
};

export interface TrackedFood {
  id: string;
  product: {
    code: string;
    product_name: string;
    image_url?: string;
    nutriments: {
      'energy-kcal_100g'?: number;
      fat_100g?: number;
      carbohydrates_100g?: number;
      proteins_100g?: number;
      [key: string]: number | undefined;
    };
  };
  /** Grams equivalent for per-100g nutrition (and display when not using volumeMl). */
  amount: number;
  /** When set and product has per-100ml data, macros use this volume. */
  volumeMl?: number;
  servingSize?: number; // in grams, legacy: full serving grams if tracked by serving count
  meal?: MealType;
  unit?: TrackUnit;
  /** Raw count the user entered (e.g. 2 pieces, 1.5 cups). */
  amountRaw?: number;
  date: string; // YYYY-MM-DD format
  timestamp: number;
}

export interface DailyCalorieTracking {
  date: string; // YYYY-MM-DD format
  foods: TrackedFood[];
  totalCalories: number;
  totalFat: number;
  totalCarbs: number;
  totalProtein: number;
}

