import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Dimensions,
  ScrollView,
  Image,
  Modal,
  Animated,
  Easing,
} from 'react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import { Stack, useRouter } from 'expo-router';
import { Scan, Search, X, Flag, UtensilsCrossed, Trash2, Globe, ChevronRight } from 'lucide-react-native';
import { useFoodScanner } from '../../contexts/FoodScannerContext';
import { Product } from '../../types/product';
import { nutritionForTrackedEntry } from '../../utils/calorieCalculation';
import Svg, { Circle, G } from 'react-native-svg';

const { width } = Dimensions.get('window');
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ─── DESIGN TOKENS — mirrors Calendar page exactly ────────────────────────────
const C = {
  bg: '#F8FAFC',
  white: '#FFFFFF',
  border: '#E5E7EB',
  borderLight: '#F3F4F6',
  text: '#111111',
  textSub: '#6B7280',
  textMuted: '#9CA3AF',
  red: '#EF4444',    redBg: '#FEF2F2',   redBorder: '#FECACA',
  green: '#22C55E',  greenBg: '#F0FDF4', greenBorder: '#BBF7D0',
  amber: '#EAB308',  amberBg: '#FEFCE8', amberBorder: '#FEF08A',
  purple: '#7C3AED', purpleBg: '#F5F3FF',purpleBorder: '#DDD6FE',
};

// ─── SHADOW PRESETS ───────────────────────────────────────────────────────────
const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  }
};

// ─── ANIMATED PROGRESS RING ──────────────────────────────────────────────────
function ProgressRing({ progress, size, strokeWidth, color, bg = C.borderLight }: {
  progress: number; size: number; strokeWidth: number; color: string; bg?: string;
}) {
  const animatedProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(animatedProgress, {
      toValue: Math.min(Math.max(progress, 0), 1),
      useNativeDriver: false, // strokeDashoffset doesn't support native driver
      friction: 8,
      tension: 40,
    }).start();
  }, [progress]);

  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const center = size / 2;
  
  const animatedStrokeDashoffset = animatedProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [circ, 0],
  });

  return (
    <Svg width={size} height={size}>
      <G rotation="-90" origin={`${center},${center}`}>
        <Circle cx={center} cy={center} r={r} stroke={bg} strokeWidth={strokeWidth} fill="none" />
        <AnimatedCircle
          cx={center} cy={center} r={r}
          stroke={color} strokeWidth={strokeWidth}
          strokeDasharray={`${circ}`} strokeDashoffset={animatedStrokeDashoffset}
          strokeLinecap="round" fill="none"
        />
      </G>
    </Svg>
  );
}

// ─── ANIMATED MACRO BAR ──────────────────────────────────────────────────────
function MacroBar({ label, value, goal, color, unit = 'g' }: {
  label: string; value: number; goal: number; color: string; unit?: string;
}) {
  const pct = Math.min(value / goal, 1) || 0;
  const animatedWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(animatedWidth, {
      toValue: pct * 100,
      useNativeDriver: false,
      friction: 7,
      tension: 50,
    }).start();
  }, [pct]);

  return (
    <View style={mb.row}>
      <View style={mb.labelRow}>
        <Text style={mb.label}>{label}</Text>
        <Text style={mb.value}>{Math.round(value)}<Text style={mb.goal}>/{goal}{unit}</Text></Text>
      </View>
      <View style={mb.track}>
        <Animated.View style={[mb.fill, { 
          backgroundColor: color,
          width: animatedWidth.interpolate({
            inputRange: [0, 100],
            outputRange: ['0%', '100%']
          })
        }]} />
      </View>
    </View>
  );
}
const mb = StyleSheet.create({
  row: { marginBottom: 12 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  label: { fontSize: 13, color: C.textSub, fontWeight: '600' },
  value: { fontSize: 13, fontWeight: '700', color: C.text },
  goal: { fontWeight: '400', color: C.textMuted },
  track: { height: 8, backgroundColor: C.borderLight, borderRadius: 99, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 99 },
});

// ─── MAIN SCREEN ──────────────────────────────────────────────────────────────
export default function ScanScreen() {
  const [searchTerm, setSearchTerm] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing] = useState<CameraType>('back');
  const [localResults, setLocalResults] = useState<Product[]>([]);
  const [remoteResults, setRemoteResults] = useState<Product[]>([]);
  
  // Animations
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;
  const laserAnim = useRef(new Animated.Value(0)).current;

  const {
    fetchProduct, getTodayTracking, getCalorieGoals, getMacroGoals,
    removeTrackedFood, searchLocalFoods, searchOpenFoodFacts,
  } = useFoodScanner();
  const router = useRouter();
  const hasScannedRef = useRef(false);
  const remoteRequestIdRef = useRef(0);

  const todayTracking = getTodayTracking();
  const goals = getCalorieGoals();
  const macroGoals = getMacroGoals();
  const goal = goals?.maintenance || 2000;
  const consumed = todayTracking.totalCalories;
  const remaining = Math.max(0, goal - consumed);
  const progress = goal > 0 ? Math.min(consumed / goal, 1) : 0;
  const isOver = consumed > goal;

  const proteinGoal = macroGoals?.protein || Math.round((goal * 0.30) / 4);
  const carbsGoal   = macroGoals?.carbs   || Math.round((goal * 0.50) / 4);
  const fatGoal     = macroGoals?.fat     || Math.round((goal * 0.20) / 9);
  const proteinConsumed = Math.round(todayTracking.totalProtein);
  const carbsConsumed   = Math.round(todayTracking.totalCarbs);
  const fatConsumed     = Math.round(todayTracking.totalFat);

  useEffect(() => {
    // Entrance animations
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, friction: 8, tension: 40, useNativeDriver: true })
    ]).start();

    // Pulse animation for scan button
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.05, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1,    duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  useEffect(() => {
    if (isScanning) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(laserAnim, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(laserAnim, { toValue: 0, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true })
        ])
      ).start();
    } else {
      laserAnim.setValue(0);
    }
  }, [isScanning]);

  useEffect(() => {
    const term = searchTerm.trim();
    setLocalResults(term && !/^\d+$/.test(term) ? searchLocalFoods(term) : []);
  }, [searchTerm, searchLocalFoods]);

  useEffect(() => {
    const term = searchTerm.trim();
    if (!term || /^\d+$/.test(term) || term.length < 3) {
      setRemoteResults([]); setRemoteLoading(false); return;
    }
    const id = ++remoteRequestIdRef.current;
    setRemoteLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await searchOpenFoodFacts(term, 10);
        if (remoteRequestIdRef.current !== id) return;
        setRemoteResults(r);
      } catch {
        if (remoteRequestIdRef.current !== id) return;
        setRemoteResults([]);
      } finally {
        if (remoteRequestIdRef.current !== id) return;
        setRemoteLoading(false);
      }
    }, 450);
    return () => clearTimeout(t);
  }, [searchTerm, searchOpenFoodFacts]);

  const clearSearch = () => { setSearchTerm(''); setLocalResults([]); setRemoteResults([]); };

  const handleManualLookup = async () => {
    if (!searchTerm.trim()) return;
    setIsLoading(true);
    try {
      const t = searchTerm.trim();
      if (/^\d+$/.test(t)) {
        const p = await fetchProduct(t);
        p ? router.push(`/product/${p.code}` as any) : Alert.alert('Not Found', 'Product not found');
      } else {
        const m = searchLocalFoods(t);
        if (m.length === 1) { clearSearch(); router.push(`/product/${m[0].code}` as any); }
        else if (m.length > 1) { setLocalResults(m); }
        else {
          const r = await searchOpenFoodFacts(t, 10);
          if (r.length === 1) { clearSearch(); router.push(`/product/${r[0].code}` as any); }
          else if (r.length > 1) { setRemoteResults(r); }
          else Alert.alert('Not Found', 'Food not found');
        }
      }
    } catch { Alert.alert('Error', 'Failed to fetch product'); }
    finally { setIsLoading(false); }
  };

  const handleBarcodeScanned = async (data: string) => {
    if (hasScannedRef.current) return;
    hasScannedRef.current = true;
    setIsScanning(false); setIsLoading(true);
    try {
      const p = await fetchProduct(data);
      if (p) { clearSearch(); router.push(`/product/${p.code}` as any); }
      else Alert.alert('Not Found', 'Product not found');
    } catch { Alert.alert('Error', 'Failed to fetch product'); }
    finally { setIsLoading(false); hasScannedRef.current = false; }
  };

  const startScanning = async () => {
    if (!permission?.granted) {
      const r = await requestPermission();
      if (!r.granted) { Alert.alert('Permission Required', 'Camera permission is required'); return; }
    }
    hasScannedRef.current = false; setIsScanning(true);
  };

  const stopScanning = () => { setIsScanning(false); hasScannedRef.current = false; };
  const handleSelectProduct = (p: Product) => { clearSearch(); router.push(`/product/${p.code}` as any); };
  const hasResults = localResults.length > 0 || remoteResults.length > 0 || remoteLoading;

  const chips = [
    { label: 'Protein', val: `${proteinConsumed}g`, bg: C.redBg,    border: C.redBorder,    text: '#DC2626' },
    { label: 'Carbs',   val: `${carbsConsumed}g`,   bg: C.greenBg,  border: C.greenBorder,  text: '#16A34A' },
    { label: 'Fat',     val: `${fatConsumed}g`,      bg: C.amberBg,  border: C.amberBorder,  text: '#CA8A04' },
    { label: 'Foods',   val: `${todayTracking.foods.length}`, bg: C.purpleBg, border: C.purpleBorder, text: C.purple },
  ];

  return (
    <View style={s.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* ── HEADER ── */}
      <View style={[s.header, shadows.sm]}>
        <View>
          <Text style={s.headerTitle}>Food Scanner</Text>
          <Text style={s.headerSub}>Track smarter, eat better</Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/profile' as any)} style={s.avatarBtn} activeOpacity={0.7}>
          <Text style={s.avatarText}>A</Text>
        </TouchableOpacity>
      </View>

      {/* ── SEARCH BAR ── */}
      <View style={s.searchWrapper}>
        <View style={[s.searchBar, shadows.sm]}>
          <Search size={18} color={C.textMuted} />
          <TextInput
            style={s.searchInput}
            placeholder="Search food or scan barcode…"
            placeholderTextColor={C.textMuted}
            value={searchTerm}
            onChangeText={setSearchTerm}
            autoCapitalize="none" autoCorrect={false} autoComplete="off"
            onSubmitEditing={handleManualLookup}
          />
          {searchTerm.length > 0 && (
            <TouchableOpacity onPress={clearSearch} activeOpacity={0.6}>
              <View style={s.clearBtn}>
                <X size={14} color={C.white} />
              </View>
            </TouchableOpacity>
          )}
        </View>
        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
          <TouchableOpacity style={[s.scanBtn, shadows.md]} onPress={startScanning} disabled={isLoading} activeOpacity={0.8}>
            <Scan size={20} color={C.white} />
          </TouchableOpacity>
        </Animated.View>
      </View>

      <ScrollView style={s.scroll} showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
        
        {/* Animated Main Content Wrapper */}
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }], gap: 16 }}>

          {/* ── SEARCH RESULTS ── */}
          {hasResults && (
            <View style={{ gap: 4 }}>
              {localResults.length > 0 && (
                <View style={{ marginBottom: 8 }}>
                  <Text style={s.resultsLabel}>LOCAL FOODS</Text>
                  {localResults.map((item) => (
                    <ResultRow key={item.code} item={item} onPress={() => handleSelectProduct(item)} isLoading={isLoading} />
                  ))}
                </View>
              )}
              {(remoteLoading || remoteResults.length > 0) && (
                <View style={{ marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <Globe size={13} color={C.textSub} />
                    <Text style={s.resultsLabel}>ONLINE</Text>
                    {remoteLoading && <ActivityIndicator size="small" color={C.text} style={{ marginLeft: 4 }} />}
                  </View>
                  {remoteResults.map((item) => (
                    <ResultRow key={item.code} item={item} onPress={() => handleSelectProduct(item)} isLoading={isLoading} remote />
                  ))}
                </View>
              )}
            </View>
          )}

          {/* ── TODAY HEADER ── */}
          <View style={s.dayHeader}>
            <Text style={s.dayLabel}>Today</Text>
            <TouchableOpacity onPress={() => router.push('/profile' as any)} style={s.editPill} activeOpacity={0.7}>
              <Text style={s.editPillText}>Edit Goals</Text>
            </TouchableOpacity>
          </View>

          {/* ── CALORIE RING CARD ── */}
          <View style={[s.card, shadows.sm]}>
            <View style={s.ringRow}>
              <View style={s.ringWrap}>
                <ProgressRing
                  progress={progress} size={120} strokeWidth={12}
                  color={isOver ? C.red : C.text} bg={C.borderLight}
                />
                <View style={s.ringCenter}>
                  <Text style={[s.ringValue, isOver && { color: C.red }]}>
                    {Math.round(remaining)}
                  </Text>
                  <Text style={s.ringUnit}>remaining</Text>
                </View>
              </View>
              <View style={s.ringStats}>
                <View style={s.statItem}>
                  <View style={[s.statDot, { backgroundColor: C.text, borderColor: C.text }]} />
                  <View>
                    <Text style={s.statNum}>{Math.round(consumed)}</Text>
                    <Text style={s.statLab}>consumed</Text>
                  </View>
                </View>
                <View style={s.divider} />
                <View style={s.statItem}>
                  <View style={[s.statDot, { backgroundColor: C.white, borderColor: C.border }]} />
                  <View>
                    <Text style={s.statNum}>{Math.max(0, goal - Math.round(consumed))}</Text>
                    <Text style={s.statLab}>remaining</Text>
                  </View>
                </View>
                <View style={s.divider} />
                <View style={s.statItem}>
                  <View style={[s.statDot, { backgroundColor: C.borderLight, borderColor: C.textMuted }]} />
                  <View>
                    <Text style={s.statNum}>{goal}</Text>
                    <Text style={s.statLab}>goal</Text>
                  </View>
                </View>
              </View>
            </View>
            {/* status banner at bottom of card */}
            <View style={[s.statusBanner, isOver ? s.statusOver : s.statusOk]}>
              <View style={[s.statusDot, { backgroundColor: isOver ? C.red : C.green }]} />
              <Text style={[s.statusText, { color: isOver ? '#DC2626' : '#16A34A' }]}>
                {isOver ? 'Over daily goal' : 'On track for today'}
              </Text>
            </View>
          </View>

          {/* ── STAT CHIPS ── */}
          <View style={s.statsGrid}>
            {chips.map(({ label, val, bg, border, text }) => (
              <View key={label} style={[s.statCard, shadows.sm, { backgroundColor: bg, borderColor: border }]}>
                <Text style={[s.statCardVal, { color: text }]}>{val}</Text>
                <Text style={[s.statCardLab, { color: text }]}>{label}</Text>
              </View>
            ))}
          </View>

          {/* ── MACROS CARD ── */}
          <View style={[s.card, shadows.sm]}>
            <Text style={s.cardTitle}>Macros</Text>
            <MacroBar label="Protein" value={proteinConsumed} goal={proteinGoal} color={C.red} />
            <MacroBar label="Carbs"   value={carbsConsumed}   goal={carbsGoal}   color={C.green} />
            <MacroBar label="Fat"     value={fatConsumed}     goal={fatGoal}     color={C.amber} />
          </View>

          {/* ── FOODS LIST ── */}
          <View style={s.listContainer}>
            {todayTracking.foods.length > 0 ? (
              <View>
                <Text style={s.foodsTitle}>Logged Foods</Text>
                {todayTracking.foods.map((food, index) => {
                  const nutrition = nutritionForTrackedEntry(food.product.nutriments, food.amount, food.volumeMl);
                  return (
                    <FoodRow
                      key={food.id} food={food} nutrition={nutrition} index={index}
                      onPress={() => router.push(`/product/${food.product.code}`)}
                      onRemove={() =>
                        Alert.alert('Remove Food', 'Remove this entry?', [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Remove', style: 'destructive', onPress: () => removeTrackedFood(food.id) },
                        ])
                      }
                    />
                  );
                })}
              </View>
            ) : (
              <View style={s.emptyState}>
                <View style={s.emptyIcon}>
                  <UtensilsCrossed size={28} color={C.textMuted} />
                </View>
                <Text style={s.emptyTitle}>Nothing logged yet</Text>
                <Text style={s.emptySub}>Search or scan to track your meals</Text>
              </View>
            )}
          </View>

          <View style={{ height: 32 }} />
        </Animated.View>
      </ScrollView>

      {/* ── CAMERA MODAL ── */}
      <Modal visible={isScanning} animationType="fade" onRequestClose={stopScanning} transparent>
        <View style={s.cameraContainer}>
          <CameraView
            style={StyleSheet.absoluteFill} facing={facing}
            onBarcodeScanned={(r) => { if (r.data) handleBarcodeScanned(r.data); }}
            barcodeScannerSettings={{ barcodeTypes: ['ean13','ean8','upc_a','upc_e','code128','code39'] }}
          >
            <View style={s.scanOverlay}>
              <View style={s.scanOverlayTop} />
              <View style={s.scanOverlayCenter}>
                <View style={s.scanOverlaySide} />
                <View style={s.scanFrame}>
                  <Animated.View style={[s.laser, {
                    transform: [{
                      translateY: laserAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, width * 0.5 - 2]
                      })
                    }]
                  }]} />
                  <View style={[s.corner, s.cornerTL]} />
                  <View style={[s.corner, s.cornerTR]} />
                  <View style={[s.corner, s.cornerBL]} />
                  <View style={[s.corner, s.cornerBR]} />
                </View>
                <View style={s.scanOverlaySide} />
              </View>
              <View style={s.scanOverlayBottom}>
                <Text style={s.scanHint}>Align barcode within the frame</Text>
              </View>
            </View>
          </CameraView>
          <TouchableOpacity style={s.closeBtn} onPress={stopScanning} activeOpacity={0.7}>
            <X size={22} color={C.white} />
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}

// ─── RESULT ROW ───────────────────────────────────────────────────────────────
function ResultRow({ item, onPress, isLoading, remote }: {
  item: Product; onPress: () => void; isLoading: boolean; remote?: boolean;
}) {
  const cal = item.nutriments['energy-kcal_100g'];
  return (
    <TouchableOpacity style={[rr.row, shadows.sm]} onPress={onPress} disabled={isLoading} activeOpacity={0.7}>
      <View style={rr.info}>
        <Text style={rr.name} numberOfLines={1}>{item.product_name}</Text>
        <Text style={rr.meta} numberOfLines={1}>
          {[remote && item.brands ? item.brands : null, cal !== undefined ? `${Math.round(cal)} kcal/100g` : null].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <ChevronRight size={16} color={C.textMuted} />
    </TouchableOpacity>
  );
}
const rr = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.white, borderRadius: 12,
    paddingVertical: 12, paddingHorizontal: 16,
    marginBottom: 8, borderWidth: 1, borderColor: C.borderLight,
  },
  info: { flex: 1, marginRight: 8 },
  name: { fontSize: 15, fontWeight: '600', color: C.text, marginBottom: 4 },
  meta: { fontSize: 12, color: C.textSub },
});

// ─── FOOD ROW ─────────────────────────────────────────────────────────────────
function FoodRow({ food, nutrition, onPress, onRemove, index }: any) {
  // Staggered entrance for list items
  const animValue = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    Animated.timing(animValue, {
      toValue: 1,
      duration: 400,
      delay: index * 100, // staggered delay
      useNativeDriver: true,
    }).start();
  }, [index]);

  return (
    <Animated.View style={{ 
      opacity: animValue, 
      transform: [{ 
        translateY: animValue.interpolate({ inputRange: [0, 1], outputRange: [15, 0] }) 
      }] 
    }}>
      <View style={[fr.row, shadows.sm]}>
        <TouchableOpacity style={fr.left} onPress={onPress} activeOpacity={0.7}>
          {food.product.image_url ? (
            <Image source={{ uri: food.product.image_url }} style={fr.img} />
          ) : (
            <View style={[fr.img, fr.imgPh]}>
              <UtensilsCrossed size={18} color={C.textMuted} />
            </View>
          )}
          <View style={fr.info}>
            <Text style={fr.name} numberOfLines={1}>{food.product.product_name}</Text>
            <Text style={fr.meta}>
              {food.meal ? `${food.meal} · ` : ''}
              {food.amountRaw != null && food.unit ? `${food.amountRaw} ${food.unit}` : `${food.amount.toFixed(0)}g`}
              {' · '}
              <Text style={{ color: C.text, fontWeight: '700' }}>{Math.round(nutrition.calories)} kcal</Text>
            </Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={fr.removeBtn} onPress={onRemove} activeOpacity={0.6}>
          <Trash2 size={16} color={C.red} />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}
const fr = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.white, borderRadius: 14,
    padding: 12, marginBottom: 12,
    borderWidth: 1, borderColor: C.borderLight,
  },
  left: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  img: { width: 50, height: 50, borderRadius: 12, backgroundColor: C.borderLight },
  imgPh: { alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600', color: C.text, marginBottom: 4 },
  meta: { fontSize: 13, color: C.textSub },
  removeBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.1)', // Transparent red
    alignItems: 'center', justifyContent: 'center', marginLeft: 8,
  },
});

// ─── MAIN STYLES ─────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },

  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingHorizontal: 20, paddingBottom: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderBottomWidth: 1, borderBottomColor: C.borderLight,
    flexDirection: 'row', alignItems: 'flex-end',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  headerTitle: { fontSize: 26, fontWeight: '800', color: C.text, letterSpacing: -0.5 },
  headerSub: { fontSize: 13, color: C.textMuted, marginTop: 4 },
  avatarBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: C.borderLight, borderWidth: 1,
    borderColor: C.border, alignItems: 'center',
    justifyContent: 'center', marginBottom: 2,
  },
  avatarText: { fontSize: 15, fontWeight: '700', color: C.text },

  searchWrapper: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 20, paddingVertical: 16,
    backgroundColor: 'transparent',
  },
  searchBar: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.white, borderRadius: 12,
    paddingHorizontal: 14, height: 48,
    borderWidth: 1, borderColor: C.borderLight, gap: 10,
  },
  searchInput: { flex: 1, fontSize: 15, color: C.text, height: '100%' },
  clearBtn: {
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: C.textMuted, alignItems: 'center', justifyContent: 'center'
  },
  scanBtn: {
    width: 48, height: 48, borderRadius: 14,
    backgroundColor: C.text,
    alignItems: 'center', justifyContent: 'center',
  },

  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 40, paddingTop: 4 },

  resultsLabel: {
    fontSize: 11, fontWeight: '700', color: C.textMuted,
    letterSpacing: 1.5, marginBottom: 10, marginLeft: 2,
  },

  dayHeader: {
    flexDirection: 'row', alignItems: 'baseline',
    justifyContent: 'space-between', paddingHorizontal: 4,
    marginBottom: 4,
  },
  dayLabel: { fontSize: 18, fontWeight: '700', color: C.text },
  editPill: {
    paddingHorizontal: 12, paddingVertical: 6,
    backgroundColor: C.white,
    borderRadius: 20, borderWidth: 1, borderColor: C.border,
    ...shadows.sm, elevation: 1,
  },
  editPillText: { fontSize: 12, fontWeight: '600', color: C.textSub },

  card: {
    backgroundColor: C.white, borderRadius: 20,
    padding: 20, borderWidth: 1, borderColor: C.borderLight,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: C.text, marginBottom: 16 },

  ringRow: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  ringWrap: { width: 120, height: 120, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  ringCenter: { position: 'absolute', alignItems: 'center' },
  ringValue: { fontSize: 24, fontWeight: '800', color: C.text },
  ringUnit: { fontSize: 12, color: C.textMuted, fontWeight: '600' },
  ringStats: { flex: 1, gap: 12 },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  statNum: { fontSize: 17, fontWeight: '700', color: C.text },
  statLab: { fontSize: 12, color: C.textMuted, fontWeight: '500' },
  divider: { height: 1, backgroundColor: C.borderLight, marginLeft: 24 },

  statusBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: 20, paddingVertical: 10, paddingHorizontal: 14,
    borderRadius: 12, borderWidth: 1,
  },
  statusOk:   { backgroundColor: 'rgba(34, 197, 94, 0.08)', borderColor: 'rgba(34, 197, 94, 0.2)' },
  statusOver: { backgroundColor: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.2)' },
  statusDot:  { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 13, fontWeight: '600' },

  statsGrid: { flexDirection: 'row', gap: 12 },
  statCard: {
    flex: 1, borderRadius: 16, padding: 14,
    alignItems: 'flex-start', borderWidth: 1, gap: 6,
  },
  statCardVal: { fontSize: 18, fontWeight: '800' },
  statCardLab: { fontSize: 12, fontWeight: '600', opacity: 0.8 },

  listContainer: { marginTop: 8 },
  foodsTitle: { fontSize: 16, fontWeight: '700', color: C.text, marginBottom: 14, marginLeft: 4 },

  emptyState: { alignItems: 'center', paddingVertical: 50, paddingHorizontal: 20 },
  emptyIcon: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: C.white, borderWidth: 1,
    borderColor: C.borderLight, alignItems: 'center',
    justifyContent: 'center', marginBottom: 16,
    ...shadows.sm,
  },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: C.text, marginBottom: 6 },
  emptySub: { fontSize: 14, color: C.textMuted, textAlign: 'center' },

  // Camera Modal with Transparency & Laser
  cameraContainer: { flex: 1, backgroundColor: '#000' },
  scanOverlay: { flex: 1 },
  scanOverlayTop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)' },
  scanOverlayBottom: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', paddingTop: 30 },
  scanOverlayCenter: { flexDirection: 'row', height: width * 0.5 },
  scanOverlaySide: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)' },
  scanHint: {
    fontSize: 15, fontWeight: '600', color: 'rgba(255,255,255,0.9)',
    letterSpacing: 0.5, textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3,
  },
  scanFrame: { width: width * 0.75, height: width * 0.5, position: 'relative', overflow: 'hidden' },
  laser: {
    width: '100%', height: 2,
    backgroundColor: '#22C55E', // Green laser
    shadowColor: '#22C55E', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 10, elevation: 5,
  },
  corner: {
    position: 'absolute', width: 30, height: 30,
    borderColor: C.white, borderWidth: 3.5,
  },
  cornerTL: { top: 0, left: 0, borderBottomWidth: 0, borderRightWidth: 0, borderTopLeftRadius: 12 },
  cornerTR: { top: 0, right: 0, borderBottomWidth: 0, borderLeftWidth: 0, borderTopRightRadius: 12 },
  cornerBL: { bottom: 0, left: 0, borderTopWidth: 0, borderRightWidth: 0, borderBottomLeftRadius: 12 },
  cornerBR: { bottom: 0, right: 0, borderTopWidth: 0, borderLeftWidth: 0, borderBottomRightRadius: 12 },
  closeBtn: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 58 : 38,
    right: 20,
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.15)', // Glassmorphism close button
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center', justifyContent: 'center',
    ...shadows.md,
  },
});