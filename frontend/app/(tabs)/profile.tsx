import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Dimensions,
  Image,
  Platform,
  Modal,
} from 'react-native';
import { Trash2, User, Activity, Shield, Download, Upload, ChevronRight, Zap, Droplets, Flame } from 'lucide-react-native';
import { Stack, useRouter } from 'expo-router';
import { useFoodScanner } from '../../contexts/FoodScannerContext';
import { UserProfile } from '../../types/profile';
import { calculateCalorieGoals, nutritionForTrackedEntry } from '../../utils/calorieCalculation';
import * as Clipboard from 'expo-clipboard';

const { width } = Dimensions.get('window');
const ALLERGY_OPTIONS = ['peanut', 'tree nuts', 'milk', 'egg', 'soy', 'wheat', 'fish', 'shellfish'];
const DEFICIENCY_OPTIONS = ['protein', 'iron', 'vitamin d', 'vitamin b12', 'calcium', 'fiber'];
const DISEASE_OPTIONS = ['diabetes', 'hypertension', 'pcos', 'thyroid', 'high cholesterol'];

// ─── Small reusable components ───────────────────────────────────────────────

function SectionHeader({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <View style={sh.row}>
      <View style={sh.iconWrap}>{icon}</View>
      <Text style={sh.title}>{title}</Text>
    </View>
  );
}
const sh = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  iconWrap: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700', color: '#111111', letterSpacing: -0.3 },
});

function FieldLabel({ label, hint }: { label: string; hint?: string }) {
  return (
    <>
      <Text style={fl.label}>{label}</Text>
      {hint ? <Text style={fl.hint}>{hint}</Text> : null}
    </>
  );
}
const fl = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: '#6B7280', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  hint: { fontSize: 12, color: '#9CA3AF', marginBottom: 8, marginTop: -4 },
});

// ─── Main screen ─────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const {
    profile,
    saveProfile,
    getCalorieGoals,
    getTodayTracking,
    removeTrackedFood,
    exportBackupJson,
    exportBackupCsv,
    exportTrackedCsvFile,
    importBackupJson,
  } = useFoodScanner();
  const router = useRouter();

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [activityLevel, setActivityLevel] = useState<UserProfile['activityLevel']>('moderate');
  const [proteinGoal, setProteinGoal] = useState('');
  const [allergies, setAllergies] = useState<string[]>([]);
  const [deficiencies, setDeficiencies] = useState<string[]>([]);
  const [diseases, setDiseases] = useState<string[]>([]);
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exportTitle, setExportTitle] = useState<'JSON Backup' | 'CSV Export'>('JSON Backup');
  const [exportText, setExportText] = useState('');
  const [importText, setImportText] = useState('');
  const [calorieGoals, setCalorieGoals] = useState(
    calculateCalorieGoals({ name: '', age: 0, height: 0, weight: 0, gender: 'male', activityLevel: 'moderate' })
  );

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setAge(profile.age.toString());
      setHeight(profile.height.toString());
      setWeight(profile.weight.toString());
      setGender(profile.gender);
      setActivityLevel(profile.activityLevel);
      setProteinGoal(profile.proteinGoal?.toString() || '');
      setAllergies(profile.allergies || []);
      setDeficiencies(profile.deficiencies || []);
      setDiseases(profile.diseases || []);
      setCalorieGoals(calculateCalorieGoals(profile));
    }
  }, [profile]);

  const handleSave = () => {
    if (!name.trim()) { Alert.alert('Error', 'Please enter your name'); return; }
    if (!age || isNaN(Number(age)) || Number(age) <= 0) { Alert.alert('Error', 'Please enter a valid age'); return; }
    if (!height || isNaN(Number(height)) || Number(height) <= 0) { Alert.alert('Error', 'Please enter a valid height (in cm)'); return; }
    if (!weight || isNaN(Number(weight)) || Number(weight) <= 0) { Alert.alert('Error', 'Please enter a valid weight (in kg)'); return; }

    const userProfile: UserProfile = {
      name: name.trim(), age: Number(age), height: Number(height), weight: Number(weight),
      gender, activityLevel,
      proteinGoal: proteinGoal && !isNaN(Number(proteinGoal)) && Number(proteinGoal) > 0 ? Number(proteinGoal) : undefined,
      allergies, deficiencies, diseases,
    };
    saveProfile(userProfile);
    setCalorieGoals(calculateCalorieGoals(userProfile));
    Alert.alert('Success', 'Profile saved successfully!');
  };

  const todayTracking = getTodayTracking();
  const goals = getCalorieGoals();

  const personalizedScore = (() => {
    if (!profile) return null;
    let score = 100;
    score -= (profile.allergies?.length || 0) * 3;
    score -= (profile.deficiencies?.length || 0) * 5;
    score -= (profile.diseases?.length || 0) * 8;
    if (todayTracking.totalProtein >= 80) score += 4;
    if (todayTracking.totalCalories > 2500) score -= 6;
    return Math.max(0, Math.min(100, score));
  })();

  const togglePick = (arr: string[], set: (v: string[]) => void, item: string) => {
    arr.includes(item) ? set(arr.filter(x => x !== item)) : set([...arr, item]);
  };

  const openExport = async (type: 'json' | 'csv') => {
    const text = type === 'json' ? exportBackupJson() : exportBackupCsv();
    setExportTitle(type === 'json' ? 'JSON Backup' : 'CSV Export');
    setExportText(text);
    setExportModalVisible(true);
  };

  const copyExport = async () => {
    if (!exportText) return;
    await Clipboard.setStringAsync(exportText);
    Alert.alert('Copied', 'Export copied to clipboard');
  };

  const handleShareCsvFile = async () => {
    const result = await exportTrackedCsvFile();
    if (!result.ok) { Alert.alert('Export failed', result.error); return; }
    Alert.alert('CSV ready', 'Use the share sheet to save the file.');
  };

  const handleImport = async () => {
    if (!importText.trim()) { Alert.alert('Error', 'Paste a JSON backup to import'); return; }
    const result = await importBackupJson(importText);
    if (result.ok) { setImportText(''); Alert.alert('Imported', 'Profile + tracked foods imported successfully'); }
    else Alert.alert('Import failed', result.error);
  };

  const calPct = goals ? Math.min(todayTracking.totalCalories / goals.maintenance, 1) : 0;
  const scoreColor = personalizedScore !== null
    ? personalizedScore >= 75 ? '#22C55E' : personalizedScore >= 50 ? '#EAB308' : '#EF4444'
    : '#9CA3AF';

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.avatarCircle}>
            <User size={22} color="#111111" />
          </View>
          <View>
            <Text style={styles.headerTitle}>Profile</Text>
            {name ? <Text style={styles.headerSub}>{name}</Text> : null}
          </View>
        </View>
        {personalizedScore !== null && (
          <View style={[styles.scoreBadge, { borderColor: scoreColor }]}>
            <Text style={[styles.scoreNum, { color: scoreColor }]}>{personalizedScore}</Text>
            <Text style={[styles.scoreLabel, { color: scoreColor }]}>score</Text>
          </View>
        )}
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>

        {/* ── Today's snapshot ── */}
        {goals && (
          <View style={styles.snapshotRow}>
            {[
              { label: 'Calories', val: `${Math.round(todayTracking.totalCalories)}`, sub: `/${goals.maintenance}`, color: '#111111', bg: '#F3F4F6' },
              { label: 'Protein', val: `${Math.round(todayTracking.totalProtein)}g`, sub: '', color: '#DC2626', bg: '#FEF2F2' },
              { label: 'Carbs', val: `${Math.round(todayTracking.totalCarbs)}g`, sub: '', color: '#16A34A', bg: '#F0FDF4' },
              { label: 'Fat', val: `${Math.round(todayTracking.totalFat)}g`, sub: '', color: '#CA8A04', bg: '#FEFCE8' },
            ].map(({ label, val, sub, color, bg }) => (
              <View key={label} style={[styles.snapCard, { backgroundColor: bg }]}>
                <Text style={[styles.snapVal, { color }]}>{val}<Text style={styles.snapSub}>{sub}</Text></Text>
                <Text style={[styles.snapLabel, { color }]}>{label}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Calorie progress bar */}
        {goals && (
          <View style={styles.card}>
            <View style={styles.calBarHeader}>
              <Text style={styles.calBarLabel}>Daily Calorie Progress</Text>
              <Text style={styles.calBarPct}>{Math.round(calPct * 100)}%</Text>
            </View>
            <View style={styles.calBarTrack}>
              <View style={[styles.calBarFill, {
                width: `${calPct * 100}%` as any,
                backgroundColor: calPct > 1 ? '#EF4444' : calPct > 0.85 ? '#EAB308' : '#22C55E',
              }]} />
            </View>
            <View style={styles.calBarFooter}>
              <Text style={styles.calBarSub}>{Math.round(todayTracking.totalCalories)} consumed</Text>
              <Text style={styles.calBarSub}>{Math.max(0, goals.maintenance - Math.round(todayTracking.totalCalories))} remaining</Text>
            </View>
          </View>
        )}

        {/* ── Personal Info ── */}
        <View style={styles.card}>
          <SectionHeader icon={<User size={15} color="#374151" />} title="Personal Information" />

          <View style={styles.twoCol}>
            <View style={styles.halfField}>
              <FieldLabel label="Name" />
              <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor="#9CA3AF" />
            </View>
            <View style={styles.halfField}>
              <FieldLabel label="Age" />
              <TextInput style={styles.input} value={age} onChangeText={setAge} placeholder="Years" keyboardType="numeric" placeholderTextColor="#9CA3AF" />
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={styles.halfField}>
              <FieldLabel label="Height (cm)" />
              <TextInput style={styles.input} value={height} onChangeText={setHeight} placeholder="cm" keyboardType="numeric" placeholderTextColor="#9CA3AF" />
            </View>
            <View style={styles.halfField}>
              <FieldLabel label="Weight (kg)" />
              <TextInput style={styles.input} value={weight} onChangeText={setWeight} placeholder="kg" keyboardType="numeric" placeholderTextColor="#9CA3AF" />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <FieldLabel label="Gender" />
            <View style={styles.segRow}>
              {(['male', 'female'] as const).map(g => (
                <TouchableOpacity key={g} style={[styles.seg, gender === g && styles.segActive]} onPress={() => setGender(g)}>
                  <Text style={[styles.segText, gender === g && styles.segTextActive]}>{g.charAt(0).toUpperCase() + g.slice(1)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <FieldLabel label="Activity Level" />
            <View style={styles.chipRow}>
              {(['sedentary', 'light', 'moderate', 'active', 'very_active'] as const).map(level => (
                <TouchableOpacity key={level} style={[styles.chip, activityLevel === level && styles.chipActive]} onPress={() => setActivityLevel(level)}>
                  <Text style={[styles.chipText, activityLevel === level && styles.chipTextActive]}>
                    {level.charAt(0).toUpperCase() + level.slice(1).replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <FieldLabel label="Custom Protein Goal (g)" hint="Leave empty to auto-calculate" />
            <TextInput style={styles.input} value={proteinGoal} onChangeText={setProteinGoal} placeholder="e.g. 150" keyboardType="numeric" placeholderTextColor="#9CA3AF" />
          </View>

          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} activeOpacity={0.85}>
            <Text style={styles.saveBtnText}>Save Profile</Text>
          </TouchableOpacity>
        </View>

        {/* ── Health Tags ── */}
        <View style={styles.card}>
          <SectionHeader icon={<Shield size={15} color="#374151" />} title="Health Profile" />

          {[
            { label: 'Allergies', options: ALLERGY_OPTIONS, arr: allergies, set: setAllergies, accent: '#EF4444', bg: '#FEF2F2', activeBorder: '#FECACA' },
            { label: 'Deficiencies', options: DEFICIENCY_OPTIONS, arr: deficiencies, set: setDeficiencies, accent: '#7C3AED', bg: '#F5F3FF', activeBorder: '#DDD6FE' },
            { label: 'Diseases / Conditions', options: DISEASE_OPTIONS, arr: diseases, set: setDiseases, accent: '#EA580C', bg: '#FFF7ED', activeBorder: '#FED7AA' },
          ].map(({ label, options, arr, set, accent, bg, activeBorder }) => (
            <View key={label} style={styles.fieldGroup}>
              <FieldLabel label={label} />
              <View style={styles.chipRow}>
                {options.map(opt => {
                  const on = arr.includes(opt);
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[styles.chip, on && { backgroundColor: bg, borderColor: activeBorder }]}
                      onPress={() => togglePick(arr, set, opt)}
                    >
                      <Text style={[styles.chipText, on && { color: accent, fontWeight: '700' }]}>{opt}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))}
        </View>

        {/* ── Calorie Goals ── */}
        {goals && (
          <View style={styles.card}>
            <SectionHeader icon={<Activity size={15} color="#374151" />} title="Calorie Goals" />
            {[
              { label: 'BMR', val: goals.bmr, sub: 'Basal Metabolic Rate', color: '#111111' },
              { label: 'TDEE', val: goals.tdee, sub: 'Total Daily Energy', color: '#111111' },
              { label: 'Maintenance', val: goals.maintenance, sub: 'Stay at current weight', color: '#3B82F6' },
              { label: 'Weight Loss', val: goals.weightLoss, sub: '−500 kcal/day', color: '#22C55E' },
              { label: 'Weight Gain', val: goals.weightGain, sub: '+500 kcal/day', color: '#EF4444' },
            ].map(({ label, val, sub, color }, i, arr) => (
              <View key={label} style={[styles.goalRow, i < arr.length - 1 && styles.goalRowBorder]}>
                <View>
                  <Text style={styles.goalLabel}>{label}</Text>
                  <Text style={styles.goalSub}>{sub}</Text>
                </View>
                <Text style={[styles.goalVal, { color }]}>{val} <Text style={styles.goalUnit}>kcal</Text></Text>
              </View>
            ))}
          </View>
        )}

        {/* ── Wellness Score ── */}
        {personalizedScore !== null && (
          <View style={[styles.card, styles.scoreCard]}>
            <View style={styles.scoreCardLeft}>
              <Text style={styles.scoreCardTitle}>Wellness Score</Text>
              <Text style={styles.scoreCardSub}>Based on your health profile and today's intake</Text>
            </View>
            <View style={[styles.scoreRing, { borderColor: scoreColor }]}>
              <Text style={[styles.scoreRingNum, { color: scoreColor }]}>{personalizedScore}</Text>
              <Text style={[styles.scoreRingLabel, { color: scoreColor }]}>/100</Text>
            </View>
          </View>
        )}

        {/* ── Today's Foods ── */}
        {todayTracking.foods.length > 0 && (
          <View style={styles.card}>
            <SectionHeader icon={<Flame size={15} color="#374151" />} title="Today's Foods" />
            <View style={styles.foodList}>
              {todayTracking.foods.map((food) => {
                const nutrition = nutritionForTrackedEntry(food.product.nutriments, food.amount, food.volumeMl);
                return (
                  <View key={food.id} style={styles.foodRow}>
                    <TouchableOpacity
                      style={styles.foodRowContent}
                      onPress={() => router.push(`/product/${food.product.code}`)}
                      activeOpacity={0.7}
                    >
                      {food.product.image_url
                        ? <Image source={{ uri: food.product.image_url }} style={styles.foodImg} />
                        : <View style={[styles.foodImg, styles.foodImgPlaceholder]}><Zap size={16} color="#9CA3AF" /></View>
                      }
                      <View style={styles.foodInfo}>
                        <Text style={styles.foodName} numberOfLines={1}>{food.product.product_name}</Text>
                        <Text style={styles.foodMeta}>
                          {food.meal ? `${food.meal} · ` : ''}
                          {food.amountRaw != null && food.unit ? `${food.amountRaw} ${food.unit}` : `${food.amount.toFixed(0)}g`}
                          {' · '}{Math.round(nutrition.calories)} kcal
                        </Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.removeBtn}
                      onPress={() => Alert.alert('Remove Food', 'Remove this from today\'s tracking?', [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Remove', style: 'destructive', onPress: () => removeTrackedFood(food.id) },
                      ])}
                    >
                      <Trash2 size={16} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* ── Backup & Transfer ── */}
        <View style={styles.card}>
          <SectionHeader icon={<Download size={15} color="#374151" />} title="Backup & Transfer" />
          <Text style={styles.backupHint}>Export your profile and tracked foods for backup or sharing across devices.</Text>

          <View style={styles.backupBtnRow}>
            <TouchableOpacity style={styles.outlineBtn} onPress={() => openExport('json')}>
              <Download size={14} color="#374151" />
              <Text style={styles.outlineBtnText}>Export JSON</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.outlineBtn} onPress={() => openExport('csv')}>
              <Download size={14} color="#374151" />
              <Text style={styles.outlineBtnText}>Preview CSV</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.solidBtn} onPress={handleShareCsvFile}>
            <Text style={styles.solidBtnText}>Save / Share CSV File</Text>
          </TouchableOpacity>

          <View style={styles.importSection}>
            <FieldLabel label="Import JSON Backup" hint="Paste your JSON backup below and tap Import" />
            <TextInput
              style={styles.importInput}
              value={importText}
              onChangeText={setImportText}
              placeholder="Paste JSON backup..."
              placeholderTextColor="#9CA3AF"
              multiline
              textAlignVertical="top"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity style={[styles.solidBtn, { marginTop: 10 }]} onPress={handleImport}>
              <Upload size={14} color="#FFFFFF" />
              <Text style={styles.solidBtnText}>Import</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ── Export Modal ── */}
      <Modal visible={exportModalVisible} animationType="slide" onRequestClose={() => setExportModalVisible(false)}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{exportTitle}</Text>
            <TouchableOpacity onPress={() => setExportModalVisible(false)} style={styles.modalCloseBtn}>
              <Text style={styles.modalCloseText}>Done</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={[styles.solidBtn, { marginHorizontal: 20, marginBottom: 12 }]} onPress={copyExport}>
            <Text style={styles.solidBtnText}>Copy to Clipboard</Text>
          </TouchableOpacity>
          <TextInput
            style={styles.exportBox}
            value={exportText}
            editable={false}
            multiline
            textAlignVertical="top"
          />
        </View>
      </Modal>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },

  // Header
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarCircle: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#E5E7EB',
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#111111', letterSpacing: -0.5 },
  headerSub: { fontSize: 13, color: '#9CA3AF', marginTop: 1 },
  scoreBadge: {
    alignItems: 'center', borderWidth: 2, borderRadius: 14,
    paddingHorizontal: 12, paddingVertical: 6,
  },
  scoreNum: { fontSize: 18, fontWeight: '800' },
  scoreLabel: { fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },

  scroll: { flex: 1 },
  content: { padding: 16, gap: 14 },

  // Snapshot row
  snapshotRow: { flexDirection: 'row', gap: 8 },
  snapCard: {
    flex: 1, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 8,
    alignItems: 'center', borderWidth: 1, borderColor: 'transparent',
  },
  snapVal: { fontSize: 15, fontWeight: '800', letterSpacing: -0.3 },
  snapSub: { fontSize: 11, fontWeight: '400' },
  snapLabel: { fontSize: 10, fontWeight: '600', marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.4, opacity: 0.7 },

  // Calorie bar
  calBarHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  calBarLabel: { fontSize: 14, fontWeight: '600', color: '#374151' },
  calBarPct: { fontSize: 14, fontWeight: '700', color: '#111111' },
  calBarTrack: { height: 8, backgroundColor: '#F3F4F6', borderRadius: 99, overflow: 'hidden', marginBottom: 8 },
  calBarFill: { height: '100%', borderRadius: 99 },
  calBarFooter: { flexDirection: 'row', justifyContent: 'space-between' },
  calBarSub: { fontSize: 12, color: '#9CA3AF' },

  // Generic card
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 18,
    borderWidth: 1, borderColor: '#E5E7EB', padding: 18,
  },

  // Form
  twoCol: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  halfField: { flex: 1 },
  fieldGroup: { marginBottom: 16 },
  input: {
    backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 15, color: '#111111',
  },

  // Segments (gender)
  segRow: { flexDirection: 'row', gap: 10 },
  seg: {
    flex: 1, paddingVertical: 12, borderRadius: 12,
    borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB',
    alignItems: 'center',
  },
  segActive: { backgroundColor: '#111111', borderColor: '#111111' },
  segText: { fontSize: 14, fontWeight: '600', color: '#6B7280' },
  segTextActive: { color: '#FFFFFF' },

  // Chips
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 13, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB',
  },
  chipActive: { backgroundColor: '#111111', borderColor: '#111111' },
  chipText: { fontSize: 13, fontWeight: '500', color: '#374151' },
  chipTextActive: { color: '#FFFFFF' },

  // Save button
  saveBtn: {
    backgroundColor: '#111111', borderRadius: 14, paddingVertical: 15,
    alignItems: 'center', marginTop: 6,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },

  // Goal rows
  goalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 13 },
  goalRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  goalLabel: { fontSize: 14, fontWeight: '600', color: '#111111' },
  goalSub: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  goalVal: { fontSize: 17, fontWeight: '800' },
  goalUnit: { fontSize: 12, fontWeight: '400', color: '#9CA3AF' },

  // Score card
  scoreCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  scoreCardLeft: { flex: 1, paddingRight: 16 },
  scoreCardTitle: { fontSize: 16, fontWeight: '700', color: '#111111' },
  scoreCardSub: { fontSize: 12, color: '#9CA3AF', marginTop: 4, lineHeight: 17 },
  scoreRing: {
    width: 68, height: 68, borderRadius: 34, borderWidth: 3,
    alignItems: 'center', justifyContent: 'center',
  },
  scoreRingNum: { fontSize: 22, fontWeight: '800', lineHeight: 24 },
  scoreRingLabel: { fontSize: 10, fontWeight: '600' },

  // Foods
  foodList: { gap: 10 },
  foodRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#F9FAFB', borderRadius: 14, padding: 10,
    borderWidth: 1, borderColor: '#F3F4F6',
  },
  foodRowContent: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  foodImg: { width: 46, height: 46, borderRadius: 10, backgroundColor: '#F3F4F6' },
  foodImgPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  foodInfo: { flex: 1 },
  foodName: { fontSize: 14, fontWeight: '600', color: '#111111' },
  foodMeta: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  removeBtn: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center',
  },

  // Backup
  backupHint: { fontSize: 13, color: '#6B7280', lineHeight: 19, marginBottom: 14 },
  backupBtnRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  outlineBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#F3F4F6', borderRadius: 12, paddingVertical: 13,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  outlineBtnText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  solidBtn: {
    backgroundColor: '#111111', borderRadius: 12, paddingVertical: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  solidBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  importSection: { marginTop: 18 },
  importInput: {
    backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, padding: 14, fontSize: 13, color: '#111111', minHeight: 120,
  },

  // Export modal
  modalContainer: {
    flex: 1, backgroundColor: '#F8FAFC',
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
  },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 16,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6', marginBottom: 12,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#111111', letterSpacing: -0.4 },
  modalCloseBtn: {
    paddingHorizontal: 14, paddingVertical: 7,
    backgroundColor: '#F3F4F6', borderRadius: 10,
  },
  modalCloseText: { fontSize: 14, fontWeight: '600', color: '#374151' },
  exportBox: {
    flex: 1, marginHorizontal: 20, backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 14,
    padding: 14, fontSize: 12, color: '#374151',
  },
});