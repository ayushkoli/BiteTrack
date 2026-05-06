import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image, TouchableOpacity,
  ActivityIndicator, Dimensions, TextInput, Modal, Alert,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Heart, ArrowLeft, Plus, X, ChevronRight, AlertCircle, CheckCircle } from 'lucide-react-native';
import { useFoodScanner } from '../../contexts/FoodScannerContext';
import { Product } from '../../types/product';
import { calculatePersonalizedHealthScore, getConditionFoodRecommendations } from '../../utils/healthScore';
import { nutritionForTrackedEntry } from '../../utils/calorieCalculation';
import { resolveTrackAmounts, inferGramsPerPiece } from '../../utils/trackingUnits';
import { MealType, TrackUnit } from '../../types/profile';
import Svg, { Circle, G } from 'react-native-svg';

const { width } = Dimensions.get('window');
const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const UNITS: { key: TrackUnit; label: string }[] = [
  { key: 'g',     label: 'g' },
  { key: 'ml',    label: 'ml' },
  { key: 'piece', label: 'pcs' },
  { key: 'cup',   label: 'cup' },
];
const MEAL_EMOJI: Record<string, string> = { breakfast: '🌅', lunch: '☀️', dinner: '🌙', snack: '🍎' };

const NUTRITION_COLORS: Record<string, { color: string; bg: string }> = {
  Calories: { color: '#111111', bg: '#F3F4F6' },
  Fat:      { color: '#CA8A04', bg: '#FEFCE8' },
  Carbs:    { color: '#16A34A', bg: '#F0FDF4' },
  Protein:  { color: '#DC2626', bg: '#FEF2F2' },
  Sugar:    { color: '#7C3AED', bg: '#F5F3FF' },
  Fiber:    { color: '#0891B2', bg: '#ECFEFF' },
  Salt:     { color: '#6B7280', bg: '#F9FAFB' },
};

// ─── INGREDIENT PARSING ───────────────────────────────────────────────────────

const HIGHLIGHT_GOOD = [
  'whole grain','whole wheat','wholegrain','oat','oats','brown rice','quinoa','barley',
  'lentil','chickpea','kidney bean','black bean','mung bean','dal','spinach','kale',
  'broccoli','carrot','tomato','almond','walnut','cashew','flaxseed','chia','sesame',
  'milk','whole milk','skimmed milk','yogurt','yoghurt','paneer','whey','egg','chicken',
  'fish','salmon','tuna','tofu','tempeh','olive oil','avocado','honey','jaggery',
  'turmeric','ginger','cinnamon','probiotic','prebiotic','organic','sprouted','fermented',
];

const HIGHLIGHT_BAD = [
  'refined flour','maida','white flour','bleached flour','enriched flour','refined sugar',
  'corn syrup','high fructose','hydrogenated','partially hydrogenated','margarine',
  'shortening','palm olein','aspartame','acesulfame','saccharin','sucralose',
  'tartrazine','sunset yellow','allura red','sodium benzoate','potassium benzoate',
  'bha','bht','tbhq','sodium nitrite','sodium nitrate','monosodium glutamate',
  'carrageenan','propylene glycol',
];

function parseIngredients(text: string): { word: string; type: 'good' | 'bad' | 'neutral' }[] {
  // Split on commas and semicolons, keeping the separators out
  const parts = text.split(/[,;]+/).map(s => s.trim()).filter(Boolean);
  return parts.map(part => {
    const lower = part.toLowerCase();
    if (HIGHLIGHT_GOOD.some(k => lower.includes(k))) return { word: part, type: 'good' };
    if (HIGHLIGHT_BAD.some(k => lower.includes(k)))  return { word: part, type: 'bad' };
    return { word: part, type: 'neutral' };
  });
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function parseServingPreset(product: Product): { unit: TrackUnit; raw: number } | null {
  const s = `${product.serving_size ?? ''} ${product.quantity ?? ''}`;
  const ml = s.match(/(\d+(?:\.\d+)?)\s*ml\b/i);
  if (ml) return { unit: 'ml', raw: parseFloat(ml[1]) };
  const g = s.match(/(\d+(?:\.\d+)?)\s*g\b/i);
  if (g) return { unit: 'g', raw: parseFloat(g[1]) };
  return null;
}

function ScoreRing({ score, color, label, grade, size = 120, sw = 10 }: {
  score: number; color: string; label: string; grade: string; size?: number; sw?: number;
}) {
  const r = (size - sw) / 2;
  const circ = r * 2 * Math.PI;
  const offset = circ * (1 - Math.min(score / 100, 1));
  const c = size / 2;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size}>
          <G rotation="-90" origin={`${c},${c}`}>
            <Circle cx={c} cy={c} r={r} stroke="#F3F4F6" strokeWidth={sw} fill="none" />
            <Circle cx={c} cy={c} r={r} stroke={color} strokeWidth={sw} fill="none"
              strokeDasharray={`${circ}`} strokeDashoffset={offset} strokeLinecap="round" />
          </G>
        </Svg>
        <View style={{ position: 'absolute', alignItems: 'center' }}>
          <Text style={{ fontSize: 32, fontWeight: '800', color: '#111111', letterSpacing: -1 }}>{score}</Text>
          <Text style={{ fontSize: 10, color: '#9CA3AF', fontWeight: '600', letterSpacing: 0.3 }}>/100</Text>
        </View>
      </View>
      {/* Grade pill below ring */}
      <View style={[scoreRingStyles.gradePill, { backgroundColor: color + '18', borderColor: color + '40' }]}>
        <Text style={[scoreRingStyles.gradeText, { color }]}>{grade}</Text>
        <Text style={[scoreRingStyles.labelText, { color }]}>{label}</Text>
      </View>
    </View>
  );
}

const scoreRingStyles = StyleSheet.create({
  gradePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 5,
    borderRadius: 20, borderWidth: 1, marginTop: 10,
  },
  gradeText:  { fontSize: 15, fontWeight: '800', letterSpacing: -0.3 },
  labelText:  { fontSize: 13, fontWeight: '600' },
});

// ─── INGREDIENTS CARD ─────────────────────────────────────────────────────────

function IngredientsCard({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const parsed = parseIngredients(text);
  const goodCount = parsed.filter(p => p.type === 'good').length;
  const badCount  = parsed.filter(p => p.type === 'bad').length;
  const MAX_SHOW  = 12;
  const visible   = expanded ? parsed : parsed.slice(0, MAX_SHOW);
  const hasMore   = parsed.length > MAX_SHOW;

  return (
    <View style={styles.sectionBlock}>
      <Text style={styles.sectionTitle}>Ingredients</Text>

      {/* Summary badges */}
      <View style={styles.ingrSummary}>
        <View style={[styles.ingrBadge, { backgroundColor: '#F0FDF4' }]}>
          <CheckCircle size={12} color="#16A34A" />
          <Text style={[styles.ingrBadgeText, { color: '#16A34A' }]}>{goodCount} wholesome</Text>
        </View>
        {badCount > 0 && (
          <View style={[styles.ingrBadge, { backgroundColor: '#FEF2F2' }]}>
            <AlertCircle size={12} color="#DC2626" />
            <Text style={[styles.ingrBadgeText, { color: '#DC2626' }]}>{badCount} concerning</Text>
          </View>
        )}
        <View style={[styles.ingrBadge, { backgroundColor: '#F3F4F6' }]}>
          <Text style={[styles.ingrBadgeText, { color: '#6B7280' }]}>{parsed.length} total</Text>
        </View>
      </View>

      {/* Ingredient chips */}
      <View style={styles.ingrChips}>
        {visible.map((item, i) => {
          const chipStyle =
            item.type === 'good'    ? styles.ingrChipGood :
            item.type === 'bad'     ? styles.ingrChipBad  :
            styles.ingrChipNeutral;
          const textStyle =
            item.type === 'good'    ? styles.ingrChipTextGood :
            item.type === 'bad'     ? styles.ingrChipTextBad  :
            styles.ingrChipTextNeutral;
          return (
            <View key={i} style={[styles.ingrChip, chipStyle]}>
              <Text style={[styles.ingrChipText, textStyle]}>{item.word}</Text>
            </View>
          );
        })}
        {hasMore && !expanded && (
          <TouchableOpacity style={[styles.ingrChip, styles.ingrChipMore]} onPress={() => setExpanded(true)}>
            <Text style={styles.ingrChipTextMore}>+{parsed.length - MAX_SHOW} more</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Legend */}
      <View style={styles.ingrLegend}>
        <View style={styles.ingrLegendItem}>
          <View style={[styles.ingrLegendDot, { backgroundColor: '#DCFCE7' }]} />
          <Text style={styles.ingrLegendText}>Wholesome</Text>
        </View>
        <View style={styles.ingrLegendItem}>
          <View style={[styles.ingrLegendDot, { backgroundColor: '#FEE2E2' }]} />
          <Text style={styles.ingrLegendText}>Concerning</Text>
        </View>
        <View style={styles.ingrLegendItem}>
          <View style={[styles.ingrLegendDot, { backgroundColor: '#F3F4F6' }]} />
          <Text style={styles.ingrLegendText}>Neutral</Text>
        </View>
      </View>

      {expanded && hasMore && (
        <TouchableOpacity style={styles.ingrCollapseBtn} onPress={() => setExpanded(false)}>
          <Text style={styles.ingrCollapseBtnText}>Show less</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─── MAIN SCREEN ──────────────────────────────────────────────────────────────

export default function ProductDetailScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [amount, setAmount] = useState('');
  const [meal, setMeal] = useState<MealType>('snack');
  const [unit, setUnit] = useState<TrackUnit>('g');
  const { fetchProduct, toggleFavorite, isFavorite, addTrackedFood, getLastAmountForProduct, profile } = useFoodScanner();
  const router = useRouter();

  useEffect(() => { if (code) loadProduct(); }, [code]);

  const loadProduct = async () => {
    if (!code) return;
    setIsLoading(true);
    setProduct(await fetchProduct(code));
    setIsLoading(false);
  };

  useEffect(() => {
    if (!showModal || !product) return;
    const last = getLastAmountForProduct(product.code);
    if (last && last.raw > 0) { setUnit(last.unit); setAmount(String(last.raw)); }
    else { setUnit('g'); setAmount(''); }
    setMeal('snack');
  }, [showModal, product?.code]);

  const handleSave = () => {
    if (!product) return;
    const raw = parseFloat(amount);
    if (!raw || raw <= 0) { Alert.alert('Error', 'Please enter a valid amount'); return; }
    const resolved = resolveTrackAmounts(product, raw, unit);
    if (!resolved.grams || resolved.grams <= 0) { Alert.alert('Error', 'Could not convert that amount'); return; }
    addTrackedFood(product, resolved.grams, { meal, unit, amountRaw: raw, volumeMl: resolved.volumeMl });
    setShowModal(false);
    setAmount('');
    setUnit('g');
    Alert.alert('Added!', 'Food added to daily tracking.');
  };

  const applyPreset = (u: TrackUnit, raw: number) => { setUnit(u); setAmount(String(raw)); };

  const pieceHintGrams = product ? inferGramsPerPiece(product) : null;
  const previewRaw = parseFloat(amount) || 0;
  const previewResolved = product && previewRaw > 0 ? resolveTrackAmounts(product, previewRaw, unit) : null;
  const previewNutrition = product && previewResolved && previewResolved.grams > 0
    ? nutritionForTrackedEntry(product.nutriments, previewResolved.grams, previewResolved.volumeMl)
    : null;

  if (isLoading) return (
    <View style={styles.center}>
      <Stack.Screen options={{ headerShown: false }} />
      <ActivityIndicator size="large" color="#111111" />
      <Text style={styles.loadingText}>Loading product…</Text>
    </View>
  );

  if (!product) return (
    <View style={styles.center}>
      <Stack.Screen options={{ headerShown: false }} />
      <Text style={styles.errorText}>Product not found</Text>
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backBtnText}>Go Back</Text>
      </TouchableOpacity>
    </View>
  );

  const healthScore = calculatePersonalizedHealthScore(product, profile ?? null);
  const conditionRecs = getConditionFoodRecommendations(profile ?? null);
  const fav = isFavorite(product.code);

  const nutrients = [
    { label: 'Calories', val: product.nutriments['energy-kcal_100g'], unit: 'kcal', decimals: 0 },
    { label: 'Fat',      val: product.nutriments.fat_100g,            unit: 'g',    decimals: 1 },
    { label: 'Carbs',    val: product.nutriments.carbohydrates_100g,  unit: 'g',    decimals: 1 },
    { label: 'Protein',  val: product.nutriments.proteins_100g,       unit: 'g',    decimals: 1 },
    { label: 'Sugar',    val: product.nutriments.sugars_100g,         unit: 'g',    decimals: 1 },
    { label: 'Fiber',    val: product.nutriments.fiber_100g,          unit: 'g',    decimals: 1 },
    { label: 'Salt',     val: product.nutriments.salt_100g,           unit: 'g',    decimals: 2 },
  ].filter(n => n.val !== undefined);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerBtn} onPress={() => router.back()}>
          <ArrowLeft size={20} color="#111111" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{product.product_name}</Text>
        <TouchableOpacity style={[styles.headerBtn, fav && styles.headerBtnFav]} onPress={() => toggleFavorite(product)}>
          <Heart size={20} color={fav ? '#EF4444' : '#111111'} fill={fav ? '#EF4444' : 'transparent'} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Product image */}
        {product.image_url && (
          <View style={styles.imgWrap}>
            <Image source={{ uri: product.image_url }} style={styles.productImg} resizeMode="contain" />
          </View>
        )}

        <View style={styles.content}>

          {/* Product name + brand */}
          <View style={styles.nameBlock}>
            <Text style={styles.productName}>{product.product_name}</Text>
            {product.brands   && <Text style={styles.brand}>{product.brands}</Text>}
            {product.quantity && <Text style={styles.qty}>{product.quantity}</Text>}
          </View>

          {/* Track CTA */}
          <TouchableOpacity style={styles.trackCta} onPress={() => setShowModal(true)} activeOpacity={0.85}>
            <Plus size={18} color="#FFFFFF" />
            <Text style={styles.trackCtaText}>Track this food</Text>
            <ChevronRight size={16} color="rgba(255,255,255,0.6)" />
          </TouchableOpacity>

          {/* Nutrition grid */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Nutrition · per 100g</Text>
            <View style={styles.nutriGrid}>
              {nutrients.map(({ label, val, unit: u, decimals }) => {
                const style = NUTRITION_COLORS[label] ?? { color: '#111111', bg: '#F3F4F6' };
                return (
                  <View key={label} style={[styles.nutriCard, { backgroundColor: style.bg }]}>
                    <Text style={[styles.nutriVal, { color: style.color }]}>
                      {decimals === 0 ? Math.round(val!) : (val as number).toFixed(decimals)}
                    </Text>
                    <Text style={[styles.nutriUnit, { color: style.color }]}>{u}</Text>
                    <Text style={[styles.nutriLabel, { color: style.color }]}>{label}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Health Score */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Health Assessment</Text>

            {/* Score hero card — ring left, breakdown right */}
            <View style={styles.scoreHero}>
              <ScoreRing
                score={healthScore.score}
                color={healthScore.color}
                label={healthScore.label}
                grade={healthScore.grade}
              />
              {/* Mini stat column */}
              <View style={styles.scoreStats}>
                <View style={[styles.scoreStat, { backgroundColor: '#F0FDF4' }]}>
                  <Text style={[styles.scoreStatNum, { color: '#16A34A' }]}>{healthScore.positives.length}</Text>
                  <Text style={[styles.scoreStatLabel, { color: '#16A34A' }]}>Positives</Text>
                </View>
                <View style={[styles.scoreStat, { backgroundColor: '#FEF2F2' }]}>
                  <Text style={[styles.scoreStatNum, { color: '#DC2626' }]}>{healthScore.warnings.length}</Text>
                  <Text style={[styles.scoreStatLabel, { color: '#DC2626' }]}>Warnings</Text>
                </View>
                <View style={[styles.scoreStat, { backgroundColor: '#F3F4F6' }]}>
                  <Text style={[styles.scoreStatNum, { color: '#374151' }]}>100</Text>
                  <Text style={[styles.scoreStatLabel, { color: '#6B7280' }]}>Max</Text>
                </View>
              </View>
            </View>

            <Text style={styles.scoreCaption}>Based on nutrition & ingredients analysis</Text>

            {/* Positives */}
            {healthScore.positives.length > 0 && (
              <View style={styles.factorSection}>
                <View style={styles.factorSectionHeader}>
                  <View style={[styles.factorSectionDot, { backgroundColor: '#22C55E' }]} />
                  <Text style={[styles.factorSectionTitle, { color: '#15803D' }]}>What's good</Text>
                </View>
                {healthScore.positives.map((p, i) => (
                  <View key={`p-${i}`} style={[styles.factorRow, styles.factorRowGood]}>
                    <Text style={styles.factorIcon}>✓</Text>
                    <Text style={[styles.factorText, { color: '#166534' }]}>{p}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Warnings */}
            {healthScore.warnings.length > 0 && (
              <View style={[styles.factorSection, { marginTop: healthScore.positives.length > 0 ? 12 : 0 }]}>
                <View style={styles.factorSectionHeader}>
                  <View style={[styles.factorSectionDot, { backgroundColor: '#EF4444' }]} />
                  <Text style={[styles.factorSectionTitle, { color: '#B91C1C' }]}>Watch out for</Text>
                </View>
                {healthScore.warnings.map((w, i) => (
                  <View key={`w-${i}`} style={[styles.factorRow, styles.factorRowBad]}>
                    <Text style={styles.factorIcon}>!</Text>
                    <Text style={[styles.factorText, { color: '#991B1B' }]}>{w}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Profile recs */}
            {conditionRecs.length > 0 && (
              <View style={[styles.factorSection, { marginTop: 12 }]}>
                <View style={styles.factorSectionHeader}>
                  <View style={[styles.factorSectionDot, { backgroundColor: '#3B82F6' }]} />
                  <Text style={[styles.factorSectionTitle, { color: '#1D4ED8' }]}>For your profile</Text>
                </View>
                {conditionRecs.map((rec, i) => (
                  <View key={i} style={[styles.factorRow, styles.factorRowBlue]}>
                    <Text style={[styles.factorIcon, { color: '#1D4ED8' }]}>→</Text>
                    <Text style={[styles.factorText, { color: '#1E40AF' }]}>{rec}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Ingredients — improved card */}
          {product.ingredients_text && (
            <IngredientsCard text={product.ingredients_text} />
          )}

          <View style={{ height: 40 }} />
        </View>
      </ScrollView>

      {/* ── Track Modal ── */}
      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.handle} />

            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Track Food</Text>
                <Text style={styles.sheetSub} numberOfLines={1}>{product.product_name}</Text>
              </View>
              <TouchableOpacity style={styles.closeBtn} onPress={() => { setShowModal(false); setAmount(''); setUnit('g'); }}>
                <X size={16} color="#374151" />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

              <Text style={styles.modalLabel}>Meal</Text>
              <View style={styles.mealGrid}>
                {MEALS.map(m => (
                  <TouchableOpacity key={m} style={[styles.mealCard, meal === m && styles.mealCardActive]} onPress={() => setMeal(m)}>
                    <Text style={styles.mealEmoji}>{MEAL_EMOJI[m]}</Text>
                    <Text style={[styles.mealText, meal === m && styles.mealTextActive]}>
                      {m.charAt(0).toUpperCase() + m.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.modalLabel}>Unit</Text>
              <View style={styles.chipRow}>
                {UNITS.map(u => (
                  <TouchableOpacity key={u.key} style={[styles.unitChip, unit === u.key && styles.unitChipActive]} onPress={() => setUnit(u.key)}>
                    <Text style={[styles.unitChipText, unit === u.key && styles.unitChipTextActive]}>{u.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.modalLabel}>Quick add</Text>
              <View style={styles.presetRow}>
                {[
                  { label: '100g',  u: 'g'   as TrackUnit, raw: 100 },
                  { label: '50g',   u: 'g'   as TrackUnit, raw: 50  },
                  { label: '250ml', u: 'ml'  as TrackUnit, raw: 250 },
                  { label: '1 cup', u: 'cup' as TrackUnit, raw: 1   },
                ].map(({ label, u, raw }) => (
                  <TouchableOpacity key={label} style={styles.preset} onPress={() => applyPreset(u, raw)}>
                    <Text style={styles.presetText}>{label}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={styles.preset} onPress={() => {
                  const p = parseServingPreset(product);
                  if (p) applyPreset(p.unit, p.raw);
                  else Alert.alert('Serving', 'No serving size found on label.');
                }}>
                  <Text style={styles.presetText}>1 serving</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.preset} onPress={() => {
                  const last = getLastAmountForProduct(product.code);
                  if (last && last.raw > 0) { setUnit(last.unit); setAmount(String(last.raw)); }
                  else Alert.alert('Last used', 'No previous amount for this food.');
                }}>
                  <Text style={styles.presetText}>Last used</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.modalLabel}>Amount ({unit === 'piece' ? 'pieces' : unit === 'cup' ? 'cups' : unit})</Text>
              <TextInput
                style={styles.amountInput}
                value={amount}
                onChangeText={setAmount}
                placeholder={unit === 'piece' ? 'e.g. 2' : unit === 'cup' ? 'e.g. 1' : 'e.g. 150'}
                keyboardType="decimal-pad"
                placeholderTextColor="#9CA3AF"
              />
              {unit === 'piece' && (
                <Text style={styles.hint}>{pieceHintGrams ? `~${pieceHintGrams}g per piece (from label)` : 'No piece weight on label — using 100g per piece as fallback.'}</Text>
              )}
              {unit === 'cup' && <Text style={styles.hint}>Liquid: 1 cup = 240ml. Dry: 1 cup ≈ 120g.</Text>}
              {product.serving_size && <Text style={styles.hint}>Label serving: {product.serving_size}</Text>}

              {previewNutrition && (
                <View style={styles.previewCard}>
                  <Text style={styles.previewTitle}>Nutrition preview</Text>
                  <View style={styles.previewChips}>
                    {[
                      { label: 'Calories', val: `${Math.round(previewNutrition.calories)} kcal`, color: '#111111', bg: '#F3F4F6' },
                      { label: 'Protein',  val: `${previewNutrition.protein.toFixed(1)}g`,        color: '#DC2626', bg: '#FEF2F2' },
                      { label: 'Carbs',    val: `${previewNutrition.carbs.toFixed(1)}g`,          color: '#16A34A', bg: '#F0FDF4' },
                      { label: 'Fat',      val: `${previewNutrition.fat.toFixed(1)}g`,            color: '#CA8A04', bg: '#FEFCE8' },
                    ].map(({ label, val, color, bg }) => (
                      <View key={label} style={[styles.previewChip, { backgroundColor: bg }]}>
                        <Text style={[styles.previewVal, { color }]}>{val}</Text>
                        <Text style={[styles.previewLabel, { color }]}>{label}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              <View style={styles.sheetBtns}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => { setShowModal(false); setAmount(''); setUnit('g'); }}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.addBtn} onPress={handleSave}>
                  <Text style={styles.addBtnText}>Add to Log</Text>
                </TouchableOpacity>
              </View>

              <View style={{ height: 32 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#F8FAFC' },
  center:      { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC', gap: 12 },
  loadingText: { fontSize: 15, color: '#9CA3AF' },
  errorText:   { fontSize: 17, color: '#EF4444', fontWeight: '600' },
  backBtn:     { backgroundColor: '#111111', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 },
  backBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 56, paddingBottom: 14, paddingHorizontal: 16,
    backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
    gap: 12,
  },
  headerBtn: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  headerBtnFav:  { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  headerTitle:   { flex: 1, fontSize: 16, fontWeight: '700', color: '#111111', textAlign: 'center' },

  // Image
  imgWrap: {
    backgroundColor: '#FFFFFF', marginHorizontal: 16, marginTop: 16,
    borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB',
    padding: 16, alignItems: 'center',
  },
  productImg: { width: width - 80, height: width - 80 },

  content: { padding: 16 },

  // Name
  nameBlock:   { marginBottom: 14, gap: 3 },
  productName: { fontSize: 22, fontWeight: '800', color: '#111111', letterSpacing: -0.5 },
  brand:       { fontSize: 14, color: '#374151', fontWeight: '600' },
  qty:         { fontSize: 13, color: '#9CA3AF' },

  // Track CTA
  trackCta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#111111', borderRadius: 14, paddingHorizontal: 18, paddingVertical: 15,
    marginBottom: 20,
  },
  trackCtaText: { flex: 1, color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginLeft: 10 },

  // Sections
  sectionBlock: { marginBottom: 22 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#111111', marginBottom: 12, letterSpacing: -0.2 },

  // Nutrition grid
  nutriGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  nutriCard: {
    width: (width - 52) / 3 - 2,
    borderRadius: 14, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center',
  },
  nutriVal:   { fontSize: 18, fontWeight: '800', letterSpacing: -0.5 },
  nutriUnit:  { fontSize: 11, fontWeight: '600', opacity: 0.7, marginTop: 1 },
  nutriLabel: { fontSize: 11, fontWeight: '600', marginTop: 4, opacity: 0.85 },

  // Score hero
  scoreHero: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB',
    padding: 20, gap: 20, marginBottom: 8,
  },
  scoreStats: { flex: 1, gap: 8 },
  scoreStat: {
    borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  scoreStatNum:   { fontSize: 18, fontWeight: '800', letterSpacing: -0.5 },
  scoreStatLabel: { fontSize: 11, fontWeight: '600' },
  scoreCaption:   { fontSize: 12, color: '#9CA3AF', marginBottom: 14, textAlign: 'center' },

  // Factor sections
  factorSection: { gap: 6 },
  factorSectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 },
  factorSectionDot:    { width: 8, height: 8, borderRadius: 4 },
  factorSectionTitle:  { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },

  factorRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10,
    borderWidth: 1,
  },
  factorRowGood: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  factorRowBad:  { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  factorRowBlue: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  factorIcon: { fontSize: 13, fontWeight: '800', color: '#22C55E', width: 16, textAlign: 'center', marginTop: 1 },
  factorText: { flex: 1, fontSize: 13, lineHeight: 19 },

  recBlock: { marginTop: 14, gap: 8 },
  recTitle: { fontSize: 13, fontWeight: '700', color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },

  // ── Ingredients card ───────────────────────────────────────────────────────
  ingrSummary: {
    flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap',
  },
  ingrBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
  },
  ingrBadgeText: { fontSize: 12, fontWeight: '600' },

  ingrChips: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 7,
  },
  ingrChip: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
  },
  ingrChipGood:    { backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#BBF7D0' },
  ingrChipBad:     { backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FECACA' },
  ingrChipNeutral: { backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#E5E7EB' },
  ingrChipMore:    { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },

  ingrChipText:        { fontSize: 12, fontWeight: '500' },
  ingrChipTextGood:    { color: '#15803D' },
  ingrChipTextBad:     { color: '#B91C1C' },
  ingrChipTextNeutral: { color: '#4B5563' },
  ingrChipTextMore:    { color: '#1D4ED8', fontWeight: '600' },

  ingrLegend: {
    flexDirection: 'row', gap: 14, marginTop: 12,
  },
  ingrLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ingrLegendDot:  { width: 10, height: 10, borderRadius: 5 },
  ingrLegendText: { fontSize: 11, color: '#9CA3AF', fontWeight: '500' },

  ingrCollapseBtn: { marginTop: 10, alignSelf: 'flex-start' },
  ingrCollapseBtnText: { fontSize: 13, color: '#6B7280', fontWeight: '600', textDecorationLine: 'underline' },

  // Modal overlay + sheet
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26,
    paddingHorizontal: 20, paddingBottom: 20, maxHeight: '92%',
  },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#E5E7EB', alignSelf: 'center', marginTop: 12, marginBottom: 6 },
  sheetHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', marginBottom: 18 },
  sheetTitle:  { fontSize: 20, fontWeight: '800', color: '#111111', letterSpacing: -0.4 },
  sheetSub:    { fontSize: 13, color: '#9CA3AF', marginTop: 2, maxWidth: width - 100 },
  closeBtn:    { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },

  modalLabel: { fontSize: 12, fontWeight: '700', color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10, marginTop: 4 },

  // Meal grid
  mealGrid:     { flexDirection: 'row', gap: 8, marginBottom: 18 },
  mealCard:     { flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center', backgroundColor: '#F9FAFB', borderWidth: 1.5, borderColor: '#E5E7EB' },
  mealCardActive: { backgroundColor: '#111111', borderColor: '#111111' },
  mealEmoji:    { fontSize: 18, marginBottom: 4 },
  mealText:     { fontSize: 10, fontWeight: '600', color: '#6B7280' },
  mealTextActive: { color: '#FFFFFF' },

  // Unit chips
  chipRow:         { flexDirection: 'row', gap: 8, marginBottom: 18 },
  unitChip:        { flex: 1, paddingVertical: 11, borderRadius: 12, alignItems: 'center', backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB' },
  unitChipActive:  { backgroundColor: '#111111', borderColor: '#111111' },
  unitChipText:    { fontSize: 14, fontWeight: '600', color: '#6B7280' },
  unitChipTextActive: { color: '#FFFFFF' },

  // Presets
  presetRow:  { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  preset:     { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#E5E7EB' },
  presetText: { fontSize: 13, fontWeight: '600', color: '#374151' },

  // Amount input
  amountInput: { backgroundColor: '#F9FAFB', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 18, fontWeight: '700', color: '#111111', marginBottom: 6 },
  hint:        { fontSize: 12, color: '#9CA3AF', marginBottom: 10 },

  // Preview
  previewCard:   { backgroundColor: '#F9FAFB', borderRadius: 14, padding: 14, marginTop: 12, marginBottom: 4, borderWidth: 1, borderColor: '#E5E7EB' },
  previewTitle:  { fontSize: 13, fontWeight: '700', color: '#374151', marginBottom: 10 },
  previewChips:  { flexDirection: 'row', gap: 8 },
  previewChip:   { flex: 1, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  previewVal:    { fontSize: 13, fontWeight: '800' },
  previewLabel:  { fontSize: 10, fontWeight: '600', marginTop: 2, opacity: 0.8 },

  // Sheet buttons
  sheetBtns:      { flexDirection: 'row', gap: 12, marginTop: 20 },
  cancelBtn:      { flex: 1, paddingVertical: 15, borderRadius: 14, alignItems: 'center', backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#E5E7EB' },
  cancelBtnText:  { fontSize: 15, fontWeight: '600', color: '#374151' },
  addBtn:         { flex: 2, paddingVertical: 15, borderRadius: 14, alignItems: 'center', backgroundColor: '#111111' },
  addBtnText:     { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
});