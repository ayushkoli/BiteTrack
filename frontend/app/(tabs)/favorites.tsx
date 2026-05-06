import { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Image,
  Platform, Modal, TextInput, ScrollView,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Heart, Plus, Trash2, ChefHat, BookOpen, Zap, Droplets, Activity, X } from 'lucide-react-native';
import { useFoodScanner } from '../../contexts/FoodScannerContext';
import { Product, CustomRecipe } from '../../types/product';

const MEAL_EMOJI: Record<string, string> = {
  breakfast: '🌅',
  lunch: '☀️',
  dinner: '🌙',
  snack: '🍎',
};

export default function FavoritesScreen() {
  const { favorites, recipes, addRecipe, removeRecipe, addRecipeToTracking } = useFoodScanner();
  const router = useRouter();

  const [modal, setModal] = useState(false);
  const [name, setName] = useState('');
  const [servingGrams, setServingGrams] = useState('100');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');

  const [useModal, setUseModal] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState<CustomRecipe | null>(null);
  const [servings, setServings] = useState('1');
  const [meal, setMeal] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('snack');

  const [tab, setTab] = useState<'favorites' | 'recipes'>('favorites');

  const resetModal = () => {
    setName(''); setServingGrams('100');
    setCalories(''); setProtein(''); setCarbs(''); setFat('');
    setModal(false);
  };

  const createRecipe = async () => {
    if (!name.trim()) return;
    await addRecipe({
      name: name.trim(),
      servingGrams: Number(servingGrams) || 100,
      calories: Number(calories) || 0,
      proteinG: Number(protein) || 0,
      carbsG: Number(carbs) || 0,
      fatG: Number(fat) || 0,
    });
    resetModal();
  };

  const renderFavorite = ({ item }: { item: Product }) => {
    const imageSource = item.image_small_url || item.image_url;
    return (
      <TouchableOpacity
        style={styles.favCard}
        onPress={() => router.push(`/product/${item.code}` as any)}
        activeOpacity={0.75}
      >
        {imageSource
          ? <Image source={{ uri: imageSource }} style={styles.favImg} />
          : <View style={[styles.favImg, styles.favImgPlaceholder]}><Zap size={18} color="#9CA3AF" /></View>
        }
        <View style={styles.favInfo}>
          <Text style={styles.favName} numberOfLines={2}>{item.product_name}</Text>
          {item.brands && <Text style={styles.favBrand} numberOfLines={1}>{item.brands}</Text>}
          {item.quantity && <Text style={styles.favQty}>{item.quantity}</Text>}
        </View>
        <View style={styles.heartWrap}>
          <Heart size={16} color="#EF4444" fill="#EF4444" />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* ── Header ── */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Favorites</Text>
          <Text style={styles.headerSub}>{favorites.length} products · {recipes.length} recipes</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setModal(true)} activeOpacity={0.8}>
          <Plus size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* ── Tab switcher ── */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, tab === 'favorites' && styles.tabActive]}
          onPress={() => setTab('favorites')}
        >
          <Heart size={14} color={tab === 'favorites' ? '#111111' : '#9CA3AF'} fill={tab === 'favorites' ? '#111111' : 'transparent'} />
          <Text style={[styles.tabText, tab === 'favorites' && styles.tabTextActive]}>Saved Products</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, tab === 'recipes' && styles.tabActive]}
          onPress={() => setTab('recipes')}
        >
          <ChefHat size={14} color={tab === 'recipes' ? '#111111' : '#9CA3AF'} />
          <Text style={[styles.tabText, tab === 'recipes' && styles.tabTextActive]}>My Recipes</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {tab === 'favorites' && (
          favorites.length === 0
            ? <EmptyState icon={<Heart size={32} color="#E5E7EB" />} text="No favourite products yet.\nTap a product and heart it to save it here." />
            : <FlatList data={favorites} renderItem={renderFavorite} keyExtractor={i => i.code} scrollEnabled={false} ItemSeparatorComponent={() => <View style={{ height: 10 }} />} />
        )}

        {tab === 'recipes' && (
          recipes.length === 0
            ? <EmptyState icon={<ChefHat size={32} color="#E5E7EB" />} text={`No custom recipes yet.\nTap + to create your first recipe.`} />
            : recipes.map((r: CustomRecipe) => (
              <RecipeCard
                key={r.id}
                recipe={r}
                onUse={() => { setSelectedRecipe(r); setServings('1'); setMeal('snack'); setUseModal(true); }}
                onDelete={() => removeRecipe(r.id)}
              />
            ))
        )}

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* ── Create Recipe Modal ── */}
      <Modal visible={modal} animationType="slide" onRequestClose={resetModal}>
        <View style={styles.modalWrap}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>New Recipe</Text>
              <Text style={styles.modalSub}>Add nutritional info per serving</Text>
            </View>
            <TouchableOpacity style={styles.modalClose} onPress={resetModal}>
              <X size={18} color="#374151" />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent} showsVerticalScrollIndicator={false}>
            <ModalField label="Recipe Name" placeholder="e.g. Protein Oats" value={name} onChange={setName} />
            <ModalField label="Serving Size (g)" placeholder="100" value={servingGrams} onChange={setServingGrams} numeric />

            <Text style={styles.modalSectionLabel}>Nutrition per serving</Text>
            <View style={styles.modalGrid}>
              <View style={styles.modalHalf}>
                <ModalField label="Calories (kcal)" placeholder="0" value={calories} onChange={setCalories} numeric accent="#111111" />
              </View>
              <View style={styles.modalHalf}>
                <ModalField label="Protein (g)" placeholder="0" value={protein} onChange={setProtein} numeric accent="#EF4444" />
              </View>
              <View style={styles.modalHalf}>
                <ModalField label="Carbs (g)" placeholder="0" value={carbs} onChange={setCarbs} numeric accent="#22C55E" />
              </View>
              <View style={styles.modalHalf}>
                <ModalField label="Fat (g)" placeholder="0" value={fat} onChange={setFat} numeric accent="#EAB308" />
              </View>
            </View>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={resetModal}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={createRecipe}>
                <Text style={styles.saveBtnText}>Save Recipe</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* ── Use Recipe Modal ── */}
      <Modal visible={useModal} animationType="slide" onRequestClose={() => setUseModal(false)}>
        <View style={styles.modalWrap}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Log Recipe</Text>
              <Text style={styles.modalSub}>{selectedRecipe?.name}</Text>
            </View>
            <TouchableOpacity style={styles.modalClose} onPress={() => setUseModal(false)}>
              <X size={18} color="#374151" />
            </TouchableOpacity>
          </View>

          <View style={styles.modalContent}>
            {selectedRecipe && (
              <View style={styles.recipeSummaryRow}>
                {[
                  { label: 'Calories', val: `${Math.round(selectedRecipe.calories * (Number(servings) || 1))}`, color: '#111111', bg: '#F3F4F6' },
                  { label: 'Protein', val: `${Math.round(selectedRecipe.proteinG * (Number(servings) || 1))}g`, color: '#DC2626', bg: '#FEF2F2' },
                  { label: 'Carbs', val: `${Math.round(selectedRecipe.carbsG * (Number(servings) || 1))}g`, color: '#16A34A', bg: '#F0FDF4' },
                  { label: 'Fat', val: `${Math.round(selectedRecipe.fatG * (Number(servings) || 1))}g`, color: '#CA8A04', bg: '#FEFCE8' },
                ].map(({ label, val, color, bg }) => (
                  <View key={label} style={[styles.summaryChip, { backgroundColor: bg }]}>
                    <Text style={[styles.summaryVal, { color }]}>{val}</Text>
                    <Text style={[styles.summaryLabel, { color }]}>{label}</Text>
                  </View>
                ))}
              </View>
            )}

            <ModalField label="Number of Servings" placeholder="1" value={servings} onChange={setServings} numeric />

            <Text style={styles.modalSectionLabel}>Meal</Text>
            <View style={styles.mealGrid}>
              {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map(m => (
                <TouchableOpacity
                  key={m}
                  style={[styles.mealCard, meal === m && styles.mealCardActive]}
                  onPress={() => setMeal(m)}
                >
                  <Text style={styles.mealEmoji}>{MEAL_EMOJI[m]}</Text>
                  <Text style={[styles.mealText, meal === m && styles.mealTextActive]}>
                    {m.charAt(0).toUpperCase() + m.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={[styles.modalBtnRow, { marginTop: 24 }]}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setUseModal(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={async () => {
                  if (!selectedRecipe) return;
                  await addRecipeToTracking(selectedRecipe, { servings: Number(servings) || 1, meal });
                  setUseModal(false);
                }}
              >
                <Text style={styles.saveBtnText}>Add to Log</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ── Small sub-components ──────────────────────────────────────────────────────

function EmptyState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <View style={es.wrap}>
      <View style={es.iconWrap}>{icon}</View>
      <Text style={es.text}>{text}</Text>
    </View>
  );
}
const es = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 32 },
  iconWrap: { width: 72, height: 72, borderRadius: 22, backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  text: { textAlign: 'center', fontSize: 14, color: '#9CA3AF', lineHeight: 22 },
});

function RecipeCard({ recipe, onUse, onDelete }: { recipe: CustomRecipe; onUse: () => void; onDelete: () => void }) {
  return (
    <View style={rc.card}>
      <View style={rc.top}>
        <View style={rc.iconCircle}><ChefHat size={16} color="#374151" /></View>
        <View style={{ flex: 1 }}>
          <Text style={rc.name}>{recipe.name}</Text>
          <Text style={rc.serving}>{recipe.servingGrams}g per serving</Text>
        </View>
        <TouchableOpacity style={rc.deleteBtn} onPress={onDelete}>
          <Trash2 size={15} color="#EF4444" />
        </TouchableOpacity>
      </View>
      <View style={rc.macroRow}>
        {[
          { label: 'Cal', val: `${recipe.calories}`, color: '#111111', bg: '#F3F4F6' },
          { label: 'Protein', val: `${recipe.proteinG}g`, color: '#DC2626', bg: '#FEF2F2' },
          { label: 'Carbs', val: `${recipe.carbsG}g`, color: '#16A34A', bg: '#F0FDF4' },
          { label: 'Fat', val: `${recipe.fatG}g`, color: '#CA8A04', bg: '#FEFCE8' },
        ].map(({ label, val, color, bg }) => (
          <View key={label} style={[rc.macroChip, { backgroundColor: bg }]}>
            <Text style={[rc.macroVal, { color }]}>{val}</Text>
            <Text style={[rc.macroLabel, { color }]}>{label}</Text>
          </View>
        ))}
      </View>
      <TouchableOpacity style={rc.useBtn} onPress={onUse} activeOpacity={0.85}>
        <BookOpen size={14} color="#FFFFFF" />
        <Text style={rc.useBtnText}>Log this recipe</Text>
      </TouchableOpacity>
    </View>
  );
}
const rc = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  iconCircle: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 15, fontWeight: '700', color: '#111111' },
  serving: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  deleteBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' },
  macroRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  macroChip: { flex: 1, borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  macroVal: { fontSize: 14, fontWeight: '800' },
  macroLabel: { fontSize: 10, fontWeight: '600', marginTop: 1, opacity: 0.8 },
  useBtn: { backgroundColor: '#111111', borderRadius: 10, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  useBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});

function ModalField({ label, placeholder, value, onChange, numeric, accent }: {
  label: string; placeholder: string; value: string;
  onChange: (v: string) => void; numeric?: boolean; accent?: string;
}) {
  return (
    <View style={mf.wrap}>
      <Text style={[mf.label, accent ? { color: accent } : {}]}>{label}</Text>
      <TextInput
        style={[mf.input, accent ? { borderColor: accent + '40' } : {}]}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
      />
    </View>
  );
}
const mf = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: { fontSize: 12, fontWeight: '600', color: '#6B7280', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
  input: { backgroundColor: '#F9FAFB', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: '#111111' },
});

// ── Main styles ───────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },

  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingHorizontal: 20, paddingBottom: 16,
    backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 26, fontWeight: '800', color: '#111111', letterSpacing: -0.5 },
  headerSub: { fontSize: 13, color: '#9CA3AF', marginTop: 2 },
  addBtn: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center',
  },

  tabBar: {
    flexDirection: 'row', backgroundColor: '#FFFFFF',
    paddingHorizontal: 16, paddingBottom: 0,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 13, borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: '#111111' },
  tabText: { fontSize: 14, fontWeight: '600', color: '#9CA3AF' },
  tabTextActive: { color: '#111111' },

  content: { padding: 16 },

  // Favorite card
  favCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14,
    borderWidth: 1, borderColor: '#E5E7EB', gap: 12,
  },
  favImg: { width: 68, height: 68, borderRadius: 12, backgroundColor: '#F3F4F6' },
  favImgPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  favInfo: { flex: 1 },
  favName: { fontSize: 15, fontWeight: '600', color: '#111111', marginBottom: 4 },
  favBrand: { fontSize: 13, color: '#374151', marginBottom: 2 },
  favQty: { fontSize: 12, color: '#9CA3AF' },
  heartWrap: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' },

  // Modal shared
  modalWrap: { flex: 1, backgroundColor: '#F8FAFC', paddingTop: Platform.OS === 'ios' ? 60 : 40 },
  modalHeader: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 16,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#111111', letterSpacing: -0.4 },
  modalSub: { fontSize: 13, color: '#9CA3AF', marginTop: 2 },
  modalClose: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  modalContent: { padding: 20 },
  modalSectionLabel: { fontSize: 12, fontWeight: '700', color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12, marginTop: 4 },
  modalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  modalHalf: { width: '47%' },
  modalBtnRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center', backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#E5E7EB' },
  cancelBtnText: { fontSize: 15, fontWeight: '600', color: '#374151' },
  saveBtn: { flex: 2, paddingVertical: 14, borderRadius: 12, alignItems: 'center', backgroundColor: '#111111' },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },

  // Use recipe modal
  recipeSummaryRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  summaryChip: { flex: 1, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  summaryVal: { fontSize: 15, fontWeight: '800' },
  summaryLabel: { fontSize: 10, fontWeight: '600', marginTop: 2, opacity: 0.8 },
  mealGrid: { flexDirection: 'row', gap: 10 },
  mealCard: {
    flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: 'center',
    backgroundColor: '#F9FAFB', borderWidth: 1.5, borderColor: '#E5E7EB',
  },
  mealCardActive: { backgroundColor: '#111111', borderColor: '#111111' },
  mealEmoji: { fontSize: 20, marginBottom: 4 },
  mealText: { fontSize: 11, fontWeight: '600', color: '#6B7280' },
  mealTextActive: { color: '#FFFFFF' },
});