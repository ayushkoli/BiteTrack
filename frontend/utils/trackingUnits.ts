import type { Product } from '../types/product';
import type { TrackUnit } from '../types/profile';

const CUP_LIQUID_ML = 240;
const CUP_DRY_G = 120;

/** Default ml→g for products without per-100ml data (water-like approximation). */
const ML_TO_G_DEFAULT = 1;

function textLooksLiquid(product: Product): boolean {
  const q = `${product.quantity ?? ''} ${product.serving_size ?? ''} ${product.categories ?? ''}`.toLowerCase();
  return /\b(ml|l\b|liter|litre|fluid|drink|beverage|milk|juice|soda|water|oil)\b/i.test(q);
}

/**
 * First numeric mass in grams from strings like "30 g", "1 piece (40 g)".
 */
export function parseGramsHint(...texts: Array<string | undefined>): number | null {
  for (const t of texts) {
    if (!t) continue;
    const m = t.match(/(\d+(?:\.\d+)?)\s*g\b/i);
    if (m) return parseFloat(m[1]);
  }
  return null;
}

/**
 * Grams for one "serving" / piece when user counts pieces — inferred from label text.
 */
export function inferGramsPerPiece(product: Product): number | null {
  const serving = product.serving_size ?? '';
  const combined = `${serving} ${product.quantity ?? ''}`.toLowerCase();
  if (/\b(piece|pieces|unit|units|slice|slices|bar|bars)\b/.test(combined)) {
    const g = parseGramsHint(serving, product.quantity);
    if (g && g > 0) return g;
  }
  const g = parseGramsHint(serving, product.quantity);
  if (g && g > 0 && g <= 500) return g;
  return null;
}

export function hasPer100mlNutrients(nutriments: Product['nutriments']): boolean {
  const n = nutriments as Record<string, unknown>;
  return (
    typeof n['energy-kcal_100ml'] === 'number' ||
    typeof n['energy_100ml'] === 'number' ||
    typeof n['fat_100ml'] === 'number' ||
    typeof n['proteins_100ml'] === 'number' ||
    typeof n['carbohydrates_100ml'] === 'number'
  );
}

export type ResolvedTrackAmounts = {
  /** Grams for per-100g nutrition (approximation where needed). */
  grams: number;
  /** When set, nutrition should use per-100ml fields for this many ml. */
  volumeMl?: number;
};

/**
 * Convert user-entered amount + unit into stored tracking fields.
 */
export function resolveTrackAmounts(
  product: Product,
  amountRaw: number,
  unit: TrackUnit
): ResolvedTrackAmounts {
  if (!amountRaw || amountRaw <= 0) return { grams: 0 };

  if (unit === 'g') {
    return { grams: amountRaw };
  }

  if (unit === 'ml') {
    if (hasPer100mlNutrients(product.nutriments)) {
      return { grams: amountRaw * ML_TO_G_DEFAULT, volumeMl: amountRaw };
    }
    return { grams: amountRaw * ML_TO_G_DEFAULT };
  }

  if (unit === 'cup') {
    const liquid = textLooksLiquid(product);
    if (liquid) {
      const ml = amountRaw * CUP_LIQUID_ML;
      if (hasPer100mlNutrients(product.nutriments)) {
        return { grams: ml * ML_TO_G_DEFAULT, volumeMl: ml };
      }
      return { grams: ml * ML_TO_G_DEFAULT };
    }
    return { grams: amountRaw * CUP_DRY_G };
  }

  if (unit === 'piece') {
    const per = inferGramsPerPiece(product);
    const gPer = per ?? 100;
    return { grams: amountRaw * gPer };
  }

  return { grams: amountRaw };
}
