import { Product, HealthScore } from '../types/product';
import { UserProfile } from '../types/profile';

// ─── SCORING PHILOSOPHY ───────────────────────────────────────────────────────
// Baseline: 50 (neutral).
// Penalties are lenient — most real foods should land C or above.
// Only truly bad nutritional profiles (ultra-processed, very high sugar+salt+sat-fat) drop to D/E.
// Positives (protein, fiber, low sugar) can genuinely push a food to A/B.
// DAIRY CONTEXT: Milk/yogurt/cheese get sat-fat lenience + implicit calcium bonus.
// INGREDIENT SCORING: Whole-food ingredients boost score; refined/artificial ingredients penalize.

// ─── INGREDIENT ANALYSIS ──────────────────────────────────────────────────────

const WHOLEFOOD_KEYWORDS = [
  'whole grain','whole wheat','wholegrain','wholewheat','oat','oats','brown rice',
  'quinoa','barley','lentil','chickpea','kidney bean','black bean','mung bean',
  'dal','dhal','spinach','kale','broccoli','carrot','tomato','onion','garlic','ginger',
  'capsicum','sweet potato','beetroot','cauliflower','apple','banana','mango',
  'strawberr','blueberr','raspberry','date','fig','apricot','raisin','sultana',
  'almond','walnut','cashew','pistachio','flaxseed','chia seed','sunflower seed',
  'pumpkin seed','sesame','hemp seed','milk','whole milk','skimmed milk','skim milk',
  'curd','yogurt','yoghurt','paneer','cheese','butter','ghee','cream','whey',
  'egg','chicken','fish','salmon','tuna','tofu','tempeh',
  'olive oil','avocado','turmeric','cumin','coriander','cardamom','cinnamon',
  'black pepper','fenugreek','mustard seed','honey','jaggery','coconut sugar','stevia',
];

const REFINED_KEYWORDS = [
  'refined flour','maida','white flour','bleached flour','enriched flour',
  'refined wheat','refined sugar','corn syrup','high fructose',
  'hydrogenated','partially hydrogenated','margarine','shortening',
  'palm olein','interesterified',
];

const CONCERNING_KEYWORDS = [
  'aspartame','acesulfame','saccharin','sucralose','neotame',
  'tartrazine','sunset yellow','allura red','brilliant blue','carmoisine','ponceau','erythrosine',
  'sodium benzoate','potassium benzoate','bha','bht','tbhq',
  'sodium nitrite','sodium nitrate','calcium propionate','sodium propionate',
  'monosodium glutamate',' msg ','disodium inosinate','disodium guanylate',
  'carrageenan','brominated vegetable oil','propylene glycol',
];

const BENEFICIAL_MARKERS: { pattern: string; bonus: number; note: string }[] = [
  { pattern: 'probiotic',       bonus: 6, note: 'Contains probiotics' },
  { pattern: 'prebiotic',       bonus: 5, note: 'Contains prebiotics' },
  { pattern: 'fortified',       bonus: 3, note: 'Fortified with nutrients' },
  { pattern: 'organic',         bonus: 3, note: 'Organic ingredients' },
  { pattern: 'sprouted',        bonus: 4, note: 'Sprouted grains (higher bioavailability)' },
  { pattern: 'fermented',       bonus: 5, note: 'Fermented — good for gut health' },
  { pattern: 'cold pressed',    bonus: 2, note: 'Cold-pressed oil' },
  { pattern: 'extra virgin',    bonus: 2, note: 'Extra virgin oil' },
  { pattern: 'no artificial',   bonus: 3, note: 'No artificial ingredients' },
  { pattern: 'no added sugar',  bonus: 4, note: 'No added sugar' },
  { pattern: 'no preservative', bonus: 2, note: 'No preservatives' },
];

function analyzeIngredients(
  ingredientsText: string | undefined
): { score: number; positives: string[]; warnings: string[] } {
  const result = { score: 0, positives: [] as string[], warnings: [] as string[] };
  if (!ingredientsText || ingredientsText.trim().length < 5) return result;

  const lower = ingredientsText.toLowerCase();

  // Wholefood count
  const wholefoodHits = WHOLEFOOD_KEYWORDS.filter(w => lower.includes(w)).length;
  if (wholefoodHits >= 5)       { result.score += 10; result.positives.push('Rich in whole-food ingredients'); }
  else if (wholefoodHits >= 3)  { result.score += 6;  result.positives.push('Contains several whole-food ingredients'); }
  else if (wholefoodHits >= 1)  { result.score += 3; }

  // Refined ingredients penalty
  const refinedHits = REFINED_KEYWORDS.filter(r => lower.includes(r));
  if (refinedHits.length >= 2)       { result.score -= 8; result.warnings.push(`Refined ingredients: ${refinedHits.slice(0, 2).join(', ')}`); }
  else if (refinedHits.length === 1) { result.score -= 4; result.warnings.push(`Contains refined ingredient: ${refinedHits[0]}`); }

  // Concerning additives penalty
  const concerningHits = CONCERNING_KEYWORDS.filter(c => lower.includes(c));
  if (concerningHits.length >= 3)       { result.score -= 10; result.warnings.push('Multiple concerning additives detected'); }
  else if (concerningHits.length === 2) { result.score -= 6;  result.warnings.push(`Concerning additives: ${concerningHits.join(', ')}`); }
  else if (concerningHits.length === 1) { result.score -= 3;  result.warnings.push(`Contains: ${concerningHits[0]}`); }

  // Beneficial markers
  for (const { pattern, bonus, note } of BENEFICIAL_MARKERS) {
    if (lower.includes(pattern)) { result.score += bonus; result.positives.push(note); }
  }

  // Ingredient list length — very long = ultra-processed signal
  const count = ingredientsText.split(',').length;
  if (count > 25)       { result.score -= 5; result.warnings.push(`Very long ingredient list (${count} items)`); }
  else if (count <= 5)  { result.score += 4; result.positives.push('Short, clean ingredient list'); }
  else if (count <= 10) { result.score += 2; }

  // First ingredient check
  const first = ingredientsText.split(',')[0].toLowerCase().trim();
  if (WHOLEFOOD_KEYWORDS.some(w => first.includes(w))) { result.score += 3; }
  if (REFINED_KEYWORDS.some(r => first.includes(r)) || first.startsWith('sugar')) {
    result.score -= 4;
    result.warnings.push('Sugar/refined ingredient is the primary ingredient');
  }

  return result;
}

// ─── DAIRY DETECTION ──────────────────────────────────────────────────────────

function isDairyProduct(product: Product): boolean {
  const text = [
    product.product_name || '',
    product.categories || '',
    product.ingredients_text || '',
    ...(product.food_groups_tags || []),
  ].join(' ').toLowerCase();

  return [
    'milk','dairy','yogurt','yoghurt','curd','paneer','cheese','butter',
    'ghee','cream','whey','lactose','casein','kefir','lassi','chaas','skyr',
  ].some(k => text.includes(k));
}

// ─── MAIN SCORE ───────────────────────────────────────────────────────────────

export function calculateHealthScore(product: Product): HealthScore {
  let score = 50;
  const warnings: string[] = [];
  const positives: string[] = [];
  const n = product.nutriments;
  const dairy = isDairyProduct(product);

  // ── 1. SUGAR (max: +12 / -14) ─────────────────────────────────────────────
  if (n.sugars_100g !== undefined) {
    const s = n.sugars_100g;
    // Dairy lactose (natural) — lenient up to 12g
    if (s < 1)        { score += 12; positives.push('Negligible sugar content'); }
    else if (s < 5)   { score += 7;  positives.push('Low sugar content'); }
    else if (s < 12)  { score += (dairy ? 3 : 1); if (dairy && s >= 5) positives.push('Natural lactose sugar (dairy)'); }
    else if (s < 20)  { score -= (dairy ? 3 : 5); }
    else if (s < 30)  { score -= 9;  warnings.push(`High sugar: ${s.toFixed(1)}g/100g`); }
    else              { score -= 14; warnings.push(`Very high sugar: ${s.toFixed(1)}g/100g`); }
  }

  // ── 2. SALT (max: +8 / -12) ───────────────────────────────────────────────
  if (n.salt_100g !== undefined) {
    const sa = n.salt_100g;
    if (sa < 0.1)      { score += 8;  positives.push('Very low salt'); }
    else if (sa < 0.5) { score += 4;  positives.push('Low salt content'); }
    else if (sa < 1.0) { score += 1; }
    else if (sa < 2.0) { score -= 4; }
    else if (sa < 3.0) { score -= 8;  warnings.push(`High salt: ${sa.toFixed(2)}g/100g`); }
    else               { score -= 12; warnings.push(`Very high salt: ${sa.toFixed(2)}g/100g`); }
  }

  // ── 3. CALORIES (max: +5 / -7) ────────────────────────────────────────────
  const calories = n['energy-kcal_100g'] ?? n.energy_100g;
  if (calories !== undefined) {
    if (calories < 80)        { score += 5;  positives.push('Very low calorie density'); }
    else if (calories < 250)  { score += 2; }
    else if (calories > 650)  { score -= 7;  warnings.push(`Very high calorie density: ${Math.round(calories)} kcal/100g`); }
    else if (calories > 500)  { score -= 3; }
  }

  // ── 4. PROTEIN (max: +18) ─────────────────────────────────────────────────
  if (n.proteins_100g !== undefined) {
    const p = n.proteins_100g;
    if (p > 25)       { score += 18; positives.push(`Excellent protein: ${p.toFixed(1)}g/100g`); }
    else if (p > 18)  { score += 13; positives.push(`Very high protein: ${p.toFixed(1)}g/100g`); }
    else if (p > 10)  { score += 8;  positives.push(`Good protein: ${p.toFixed(1)}g/100g`); }
    else if (p > 5)   { score += 4;  positives.push('Moderate protein'); }
    else if (p > 2)   { score += 1; }
  }

  // ── 5. FIBER (max: +14) ───────────────────────────────────────────────────
  if (n.fiber_100g !== undefined) {
    const f = n.fiber_100g;
    if (f > 8)        { score += 14; positives.push(`Excellent fiber: ${f.toFixed(1)}g/100g`); }
    else if (f > 5)   { score += 10; positives.push(`High fiber: ${f.toFixed(1)}g/100g`); }
    else if (f > 3)   { score += 6;  positives.push(`Good fiber: ${f.toFixed(1)}g/100g`); }
    else if (f > 1.5) { score += 3; }
    else if (f > 0.5) { score += 1; }
  }

  // ── 6. SATURATED FAT (max: +5 / -10) — dairy gets lenient thresholds ──────
  if (n['saturated-fat_100g'] !== undefined) {
    const sf = n['saturated-fat_100g'];
    if (sf < (dairy ? 1.5 : 1))       { score += 5;  positives.push('Very low saturated fat'); }
    else if (sf < 3)                   { score += 2; }
    else if (sf < (dairy ? 8 : 5))     { score += 0; }
    else if (sf < (dairy ? 14 : 8))    { score -= (dairy ? 3 : 7);  if (!dairy) warnings.push(`High saturated fat: ${sf.toFixed(1)}g/100g`); }
    else                               { score -= (dairy ? 6 : 10); warnings.push(`Very high saturated fat: ${sf.toFixed(1)}g/100g`); }
  }

  // ── 7. CALCIUM BONUS (+8 max) — critical for dairy fairness ───────────────
  if (n.calcium_100g !== undefined && n.calcium_100g > 0) {
    if (n.calcium_100g > 0.3)       { score += 8; positives.push(`Excellent calcium: ${(n.calcium_100g * 1000).toFixed(0)}mg/100g`); }
    else if (n.calcium_100g > 0.15) { score += 5; positives.push(`Good calcium source: ${(n.calcium_100g * 1000).toFixed(0)}mg/100g`); }
    else if (n.calcium_100g > 0.05) { score += 2; positives.push('Contains calcium'); }
  } else if (dairy) {
    // Dairy without explicit calcium data — assume good calcium
    score += 5;
    positives.push('Good calcium source (dairy)');
  }

  // ── 8. TOTAL FAT (max: +2 / -4) ───────────────────────────────────────────
  if (n.fat_100g !== undefined) {
    const ft = n.fat_100g;
    if (ft < 2)                 { score += 2; }
    else if (ft > 45 && !dairy) { score -= 4; warnings.push(`Very high total fat: ${ft.toFixed(1)}g/100g`); }
    else if (ft > 30 && !dairy) { score -= 2; }
  }

  // ── 9. MICRONUTRIENT BONUSES ──────────────────────────────────────────────
  if (n.iron_100g !== undefined && n.iron_100g > 0.003) {
    score += 4; positives.push(`Iron source: ${(n.iron_100g * 1000).toFixed(1)}mg/100g`);
  }
  if (n['vitamin-d_100g'] !== undefined && n['vitamin-d_100g'] > 0) {
    score += 4; positives.push('Contains vitamin D');
  }
  if (n['vitamin-c_100g'] !== undefined && n['vitamin-c_100g'] > 0.01) {
    score += 3; positives.push('Good vitamin C source');
  }
  if (n.potassium_100g !== undefined && n.potassium_100g > 0.2) {
    score += 2; positives.push('Good potassium source');
  }

  // ── 10. ADDITIVES (max: -10) ──────────────────────────────────────────────
  if (product.additives_tags && product.additives_tags.length > 0) {
    const count = product.additives_tags.length;
    if (count >= 10)    { score -= 10; warnings.push(`Many additives: ${count} found`); }
    else if (count >= 6){ score -= 6;  warnings.push(`Several additives: ${count} found`); }
    else if (count >= 3){ score -= 3; }
    else if (count >= 1){ score -= 1; }
  }

  // ── 11. NOVA GROUP (max: +8 / -8) ─────────────────────────────────────────
  if (product.nova_group !== undefined) {
    if (product.nova_group === 1)      { score += 8;  positives.push('Minimally processed (NOVA 1)'); }
    else if (product.nova_group === 2) { score += 4;  positives.push('Culinary ingredient (NOVA 2)'); }
    else if (product.nova_group === 3) { score -= 3; }
    else if (product.nova_group === 4) { score -= 8;  warnings.push('Ultra-processed food (NOVA 4)'); }
  }

  // ── 12. NUTRI-SCORE CROSS-CHECK (max: +6 / -6) ────────────────────────────
  if (product.nutriscore_grade) {
    const g = product.nutriscore_grade.toUpperCase();
    if (g === 'A')     { score += 6;  positives.push('Nutri-Score A'); }
    else if (g === 'B'){ score += 3; }
    else if (g === 'D'){ score -= 3; }
    else if (g === 'E'){ score -= 6;  warnings.push('Nutri-Score E'); }
  }

  // ── 13. INGREDIENT ANALYSIS (max: +14 / -12) ──────────────────────────────
  const ingr = analyzeIngredients(product.ingredients_text);
  score += ingr.score;
  warnings.push(...ingr.warnings);
  positives.push(...ingr.positives);

  // ── CLAMP & GRADE ─────────────────────────────────────────────────────────
  score = Math.round(Math.max(0, Math.min(100, score)));

  let grade: 'A' | 'B' | 'C' | 'D' | 'E';
  let color: string;
  let label: string;

  if (score >= 75)      { grade = 'A'; color = '#10B981'; label = 'Excellent'; }
  else if (score >= 60) { grade = 'B'; color = '#84CC16'; label = 'Good'; }
  else if (score >= 44) { grade = 'C'; color = '#F59E0B'; label = 'Average'; }
  else if (score >= 28) { grade = 'D'; color = '#F97316'; label = 'Poor'; }
  else                  { grade = 'E'; color = '#EF4444'; label = 'Very Poor'; }

  return { score, grade, color, label, warnings, positives };
}

// ─── NUTRIENT FORMATTING ──────────────────────────────────────────────────────
export function formatNutrient(value: number | undefined, unit: string = 'g'): string {
  if (value === undefined) return 'N/A';
  return `${value.toFixed(1)}${unit}`;
}

// ─── NUTRIENT COLOR ───────────────────────────────────────────────────────────
export function getNutrientColor(
  value: number | undefined,
  type: 'sugar' | 'salt' | 'fat' | 'protein' | 'fiber'
): string {
  if (value === undefined) return '#6B7280';
  switch (type) {
    case 'sugar':
      if (value < 5)   return '#10B981';
      if (value < 12)  return '#84CC16';
      if (value < 20)  return '#F59E0B';
      if (value < 30)  return '#F97316';
      return '#EF4444';
    case 'salt':
      if (value < 0.5) return '#10B981';
      if (value < 1.0) return '#84CC16';
      if (value < 2.0) return '#F59E0B';
      if (value < 3.0) return '#F97316';
      return '#EF4444';
    case 'fat':
      if (value < 3)   return '#10B981';
      if (value < 5)   return '#84CC16';
      if (value < 8)   return '#F59E0B';
      if (value < 14)  return '#F97316';
      return '#EF4444';
    case 'protein':
      if (value > 18)  return '#10B981';
      if (value > 10)  return '#84CC16';
      if (value > 5)   return '#F59E0B';
      if (value > 2)   return '#F97316';
      return '#9CA3AF';
    case 'fiber':
      if (value > 5)   return '#10B981';
      if (value > 3)   return '#84CC16';
      if (value > 1.5) return '#F59E0B';
      if (value > 0.5) return '#F97316';
      return '#9CA3AF';
    default:
      return '#6B7280';
  }
}

// ─── PERSONALIZED SCORE — kept exactly as-is ─────────────────────────────────
export function calculatePersonalizedHealthScore(
  product: Product,
  profile: UserProfile | null
): HealthScore {
  const base = calculateHealthScore(product);
  if (!profile) return base;

  let score = base.score;
  const warnings = [...base.warnings];
  const positives = [...base.positives];

  const allergies    = (profile.allergies    || []).map((a) => a.toLowerCase().trim()).filter(Boolean);
  const deficiencies = (profile.deficiencies || []).map((d) => d.toLowerCase().trim()).filter(Boolean);
  const diseases     = (profile.diseases     || []).map((d) => d.toLowerCase().trim()).filter(Boolean);

  const haystack = [
    product.ingredients_text || '',
    product.allergens || '',
    product.product_name || '',
  ].join(' ').toLowerCase();

  for (const allergy of allergies) {
    if (haystack.includes(allergy)) {
      score -= 30;
      warnings.push(`⚠️ Allergy alert: may contain ${allergy}`);
    }
  }

  const sugar = product.nutriments.sugars_100g ?? 0;
  const salt  = product.nutriments.salt_100g   ?? 0;

  if (diseases.some((d) => d.includes('diabet'))) {
    if (sugar > 15)     { score -= 10; warnings.push('Diabetic concern: high sugar'); }
    else if (sugar > 8) { score -= 5;  warnings.push('Diabetic note: moderate sugar'); }
    else if (sugar < 3) { score += 5;  positives.push('Diabetes-friendly: low sugar'); }
  }

  if (diseases.some((d) => d.includes('hypert') || d.includes('blood pressure'))) {
    if (salt > 1.5)     { score -= 10; warnings.push('BP concern: high salt'); }
    else if (salt > 0.6){ score -= 4; }
    else if (salt < 0.3){ score += 5;  positives.push('BP-friendly: low salt'); }
  }

  if (diseases.some((d) => d.includes('cholesterol'))) {
    const sf = product.nutriments['saturated-fat_100g'] ?? 0;
    const fi = product.nutriments.fiber_100g ?? 0;
    if (sf > 5)   { score -= 8;  warnings.push('Cholesterol concern: high saturated fat'); }
    if (fi > 5)   { score += 6;  positives.push('Heart-healthy: good fiber'); }
  }

  if (deficiencies.some((d) => d.includes('protein'))) {
    const p = product.nutriments.proteins_100g ?? 0;
    if (p >= 15)    { score += 10; positives.push('Great for protein deficiency'); }
    else if (p >= 8){ score += 5;  positives.push('Helps with protein intake'); }
  }

  if (deficiencies.some((d) => d.includes('iron'))) {
    const iron = product.nutriments.iron_100g ?? 0;
    if (iron > 0.004)  { score += 8; positives.push('Good iron source'); }
    else if (iron > 0) { score += 4; positives.push('Contains some iron'); }
  }

  if (deficiencies.some((d) => d.includes('calcium'))) {
    const ca = product.nutriments.calcium_100g ?? 0;
    if (ca > 0.15)  { score += 8; positives.push('Good calcium source'); }
    else if (ca > 0){ score += 4; }
  }

  if (deficiencies.some((d) => d.includes('vitamin d'))) {
    const vd = product.nutriments['vitamin-d_100g'] ?? 0;
    if (vd > 0) { score += 6; positives.push('Contains vitamin D'); }
  }

  if (deficiencies.some((d) => d.includes('fiber') || d.includes('fibre'))) {
    const fi = product.nutriments.fiber_100g ?? 0;
    if (fi >= 6)     { score += 8; positives.push('Excellent for fiber intake'); }
    else if (fi >= 3){ score += 4; positives.push('Good fiber source'); }
  }

  score = Math.round(Math.max(0, Math.min(100, score)));

  const grade: HealthScore['grade'] =
    score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 44 ? 'C' : score >= 28 ? 'D' : 'E';

  const colorMap = { A: '#10B981', B: '#84CC16', C: '#F59E0B', D: '#F97316', E: '#EF4444' };
  const labelMap = { A: 'Excellent', B: 'Good', C: 'Average', D: 'Poor', E: 'Very Poor' };

  return { score, grade, color: colorMap[grade], label: labelMap[grade], warnings, positives };
}

// ─── CONDITION-BASED RECOMMENDATIONS ─────────────────────────────────────────
export function getConditionFoodRecommendations(profile: UserProfile | null): string[] {
  if (!profile) return [];
  const out = new Set<string>();
  const diseases     = (profile.diseases     || []).map((x) => x.toLowerCase());
  const deficiencies = (profile.deficiencies || []).map((x) => x.toLowerCase());
  const allergies    = (profile.allergies    || []).map((x) => x.toLowerCase());

  if (diseases.some((d) => d.includes('diabet'))) {
    out.add('Low-sugar options: eggs, paneer, dal, plain greek yogurt, nuts (if tolerated)');
  }
  if (diseases.some((d) => d.includes('hypert') || d.includes('blood pressure'))) {
    out.add('Low-sodium options: fresh fruits, plain oats, unsalted curd, boiled legumes');
  }
  if (diseases.some((d) => d.includes('cholesterol'))) {
    out.add('Heart-healthy picks: oats, beans, fish, tofu — avoid full-fat dairy and fried foods');
  }
  if (deficiencies.some((d) => d.includes('iron'))) {
    out.add('Iron-rich foods: spinach, legumes, red meat, fortified cereals');
  }
  if (deficiencies.some((d) => d.includes('protein'))) {
    out.add('Protein-rich foods: eggs, paneer, chicken breast, lentils, tofu');
  }
  if (deficiencies.some((d) => d.includes('calcium'))) {
    out.add('Calcium sources: milk, yogurt, cheese, fortified plant milks, ragi');
  }
  if (deficiencies.some((d) => d.includes('vitamin d'))) {
    out.add('Vitamin D sources: eggs, fatty fish (salmon/mackerel), fortified dairy/cereals');
  }
  if (deficiencies.some((d) => d.includes('fiber') || d.includes('fibre'))) {
    out.add('High-fiber foods: whole grains, oats, lentils, vegetables, fruits with skin');
  }
  if (allergies.includes('milk') || allergies.includes('dairy')) {
    out.add('Dairy-free proteins: soy milk, tofu, legumes, eggs (if tolerated)');
  }
  if (allergies.some((a) => a.includes('peanut') || a.includes('tree nut') || a.includes('nut'))) {
    out.add('Nut-free proteins: eggs, chicken, fish, lentils, seeds (if tolerated)');
  }
  if (allergies.includes('gluten') || allergies.includes('wheat')) {
    out.add('Gluten-free staples: rice, potato, corn, lentils, quinoa, tapioca');
  }

  return Array.from(out);
}