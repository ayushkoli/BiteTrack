import * as ImagePicker from 'expo-image-picker';
import Constants from 'expo-constants';
import React, { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ImagePlus, ScanLine, TriangleAlert } from 'lucide-react-native';
import localFoods from '../../data/localFoods';
import { Product } from '../../types/product';

const BASE_URL = 'http://localhost:5000';

const KNOWN_LABELS = [
  'mango',
  'pomegranate',
  'banana',
  'guava',
  'pineapple',
  'watermelon',
  'tomato',
  'carrot',
  'potato',
  'pepper',
  'onion',
  'eggplant',
] as const;
type KnownLabel = typeof KNOWN_LABELS[number];

const LABEL_TO_LOCAL_CODE: Record<KnownLabel, string> = {
  mango: 'local-mango',
  pomegranate: 'local-pomegranate',
  banana: 'local-banana',
  guava: 'local-guava',
  pineapple: 'local-pineapple',
  watermelon: 'local-watermelon',
  tomato: 'local-tomato',
  carrot: 'local-carrot',
  potato: 'local-potato',
  pepper: 'local-bell-pepper',
  onion: 'local-onion',
  eggplant: 'local-eggplant',
};

interface PredictionItem {
  label: string;
  confidence: number;
}

interface PredictResponse {
  prediction: string;
  confidence: number;
  top3: PredictionItem[];
}

interface ApiErrorResponse {
  error?: string;
}

interface HealthResponse {
  status: string;
  labels: string[];
}

const normalizeConfidence = (value: number): number => {
  // Supports backend values returned as 0-1 OR 0-100.
  return value > 1 ? value : value * 100;
};

const normalizeLabel = (label: string): string => label.trim().toLowerCase().replace(/\s+/g, ' ');
const isKnownLabel = (label: string): label is KnownLabel =>
  KNOWN_LABELS.includes(label as KnownLabel);

const getCandidateBaseUrls = (): string[] => {
  const urls = new Set<string>([BASE_URL, 'http://127.0.0.1:5000']);

  if (Platform.OS === 'android') {
    urls.add('http://10.0.2.2:5000');
  }

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host) {
      urls.add(`http://${host}:5000`);
    }
  }

  return Array.from(urls);
};

export default function AiClassifierScreen() {
  const router = useRouter();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCheckingBackend, setIsCheckingBackend] = useState(false);
  const [backendStatus, setBackendStatus] = useState<'unknown' | 'online' | 'offline'>('unknown');
  const [activeBaseUrl, setActiveBaseUrl] = useState(BASE_URL);
  const [customBaseUrl, setCustomBaseUrl] = useState('http://192.168.29.202:5000');

  const canClassify = Boolean(imageUri) && !isLoading;

  const top3 = useMemo(() => result?.top3 ?? [], [result]);
  const localFoodByCode = useMemo(() => {
    const map = new Map<string, Product>();
    localFoods.forEach((food) => map.set(food.code, food));
    return map;
  }, []);

  const topPredictionFood = useMemo(() => {
    if (!result?.prediction) return null;
    const normalized = normalizeLabel(result.prediction);
    if (!isKnownLabel(normalized)) return null;
    const code = LABEL_TO_LOCAL_CODE[normalized];
    return localFoodByCode.get(code) ?? null;
  }, [result?.prediction, localFoodByCode]);

  const resolveWorkingBaseUrl = async (): Promise<string | null> => {
    const custom = customBaseUrl.trim();
    const candidates = custom ? [custom, ...getCandidateBaseUrls()] : getCandidateBaseUrls();
    for (const candidate of candidates) {
      try {
        const normalized = candidate.replace(/\/+$/, '');
        const response = await fetch(`${normalized}/health?t=${Date.now()}`);
        const data = (await response.json()) as HealthResponse | ApiErrorResponse;
        if (response.ok && 'status' in data && data.status === 'ok') {
          return normalized;
        }
      } catch (_err) {
        // Try next candidate.
      }
    }
    return null;
  };

  const checkBackend = async () => {
    setIsCheckingBackend(true);
    setError(null);
    try {
      const workingBaseUrl = await resolveWorkingBaseUrl();
      if (!workingBaseUrl) {
        throw new Error('Health check failed for all candidate URLs');
      }
      setActiveBaseUrl(workingBaseUrl);
      setBackendStatus('online');
    } catch (_err) {
      setBackendStatus('offline');
      setError('Backend is not reachable. Start Model-Food API with: python app.py, then tap Check backend.');
    } finally {
      setIsCheckingBackend(false);
    }
  };

  const pickImage = async () => {
    try {
      setError(null);
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('Media library permission is required to upload an image.');
        return;
      }

      const pickResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 1,
        base64: Platform.OS === 'web',
      });

      if (pickResult.canceled || !pickResult.assets?.length) {
        return;
      }

      setResult(null);
      setSelectedAsset(pickResult.assets[0]);
      setImageUri(pickResult.assets[0].uri);
    } catch (_err) {
      setError('Unable to open image picker. Please try again.');
    }
  };

  const classifyImage = async () => {
    if (!imageUri || !selectedAsset) {
      return;
    }

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const workingBaseUrl = await resolveWorkingBaseUrl();
      if (!workingBaseUrl) {
        throw new Error('Backend unreachable');
      }
      setActiveBaseUrl(workingBaseUrl);
      setBackendStatus('online');

      const formData = new FormData();
      const filename = imageUri.split('/').pop() ?? 'food.jpg';
      const extension = filename.split('.').pop()?.toLowerCase();
      const mimeType = extension ? `image/${extension === 'jpg' ? 'jpeg' : extension}` : 'image/jpeg';

      if (Platform.OS === 'web') {
        const webFile = (selectedAsset as any).file as File | undefined;
        if (webFile) {
          formData.append('image', webFile, filename);
        } else if (selectedAsset.base64) {
          // Web fallback when File object is unavailable.
          const response = await fetch(`${workingBaseUrl}/predict`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              image_base64: selectedAsset.base64,
            }),
          });
          const data = (await response.json()) as PredictResponse | ApiErrorResponse;
          if (!response.ok) {
            const message = 'error' in data && data.error ? data.error : 'Request failed.';
            throw new Error(message);
          }
          setResult(data as PredictResponse);
          return;
        } else {
          const blob = await fetch(imageUri).then((r) => r.blob());
          formData.append('image', blob, filename);
        }
      } else {
        formData.append('image', {
          uri: imageUri,
          name: filename,
          type: mimeType,
        } as any);
      }

      const response = await fetch(`${workingBaseUrl}/predict`, {
        method: 'POST',
        body: formData as never,
      });

      const data = (await response.json()) as PredictResponse | ApiErrorResponse;
      if (!response.ok) {
        const message = 'error' in data && data.error ? data.error : 'Request failed.';
        throw new Error(message);
      }

      setResult(data as PredictResponse);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong.';
      if (message.toLowerCase().includes('network') || message.toLowerCase().includes('unreachable')) {
        setBackendStatus('offline');
        setError('Server unreachable. Make sure Flask is running and tap Check Backend.');
      } else {
        setBackendStatus('online');
        setError(message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>


      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Backend</Text>
          <Text style={styles.backendUrl}>{activeBaseUrl}</Text>
          <TextInput
            style={styles.backendInput}
            value={customBaseUrl}
            onChangeText={setCustomBaseUrl}
            placeholder="Phone fix: http://192.168.x.x:5000"
            placeholderTextColor="#9CA3AF"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View style={styles.backendRow}>
            <Text style={styles.statusText}>
              Status:{' '}
              <Text style={backendStatus === 'online' ? styles.online : backendStatus === 'offline' ? styles.offline : styles.unknown}>
                {backendStatus}
              </Text>
            </Text>
            <Pressable style={styles.checkButton} onPress={checkBackend} disabled={isCheckingBackend}>
              {isCheckingBackend ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.checkButtonText}>Check backend</Text>}
            </Pressable>
          </View>
        </View>

        <View style={styles.card}>
          <Pressable style={styles.uploadButton} onPress={pickImage}>
            <ImagePlus size={18} color="#FFFFFF" />
            <Text style={styles.uploadButtonText}>Upload image</Text>
          </Pressable>

          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.previewImage} resizeMode="cover" />
          ) : (
            <View style={styles.previewPlaceholder}>
              <Text style={styles.previewText}>No image selected</Text>
            </View>
          )}

          <Pressable style={[styles.classifyButton, !canClassify && styles.classifyButtonDisabled]} onPress={classifyImage} disabled={!canClassify}>
            {isLoading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.classifyButtonText}>Classify</Text>}
          </Pressable>

          {error ? (
            <View style={styles.errorBox}>
              <TriangleAlert size={18} color="#DC2626" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
        </View>

        {result ? (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Top prediction</Text>
            <Text style={styles.prediction}>{result.prediction}</Text>
            <Text style={styles.predictionConfidence}>{normalizeConfidence(result.confidence).toFixed(2)}%</Text>

            {topPredictionFood ? (
              <View style={styles.macroCard}>
                <Text style={styles.sectionLabel}>Nutrition per 100g</Text>
                <View style={styles.macroGrid}>
                  <View style={[styles.macroItem, { backgroundColor: '#F3F4F6' }]}>
                    <Text style={[styles.macroValue, { color: '#111111' }]}>
                      {Math.round(topPredictionFood.nutriments['energy-kcal_100g'] ?? 0)}
                    </Text>
                    <Text style={[styles.macroLabel, { color: '#111111' }]}>Calories</Text>
                  </View>
                  <View style={[styles.macroItem, { backgroundColor: '#FEF2F2' }]}>
                    <Text style={[styles.macroValue, { color: '#DC2626' }]}>
                      {(topPredictionFood.nutriments.proteins_100g ?? 0).toFixed(1)}g
                    </Text>
                    <Text style={[styles.macroLabel, { color: '#DC2626' }]}>Protein</Text>
                  </View>
                  <View style={[styles.macroItem, { backgroundColor: '#F0FDF4' }]}>
                    <Text style={[styles.macroValue, { color: '#16A34A' }]}>
                      {(topPredictionFood.nutriments.carbohydrates_100g ?? 0).toFixed(1)}g
                    </Text>
                    <Text style={[styles.macroLabel, { color: '#16A34A' }]}>Carbs</Text>
                  </View>
                  <View style={[styles.macroItem, { backgroundColor: '#FEFCE8' }]}>
                    <Text style={[styles.macroValue, { color: '#CA8A04' }]}>
                      {(topPredictionFood.nutriments.fat_100g ?? 0).toFixed(1)}g
                    </Text>
                    <Text style={[styles.macroLabel, { color: '#CA8A04' }]}>Fat</Text>
                  </View>
                </View>
                <Pressable style={styles.trackButton} onPress={() => router.push(`/product/${topPredictionFood.code}` as any)}>
                  <Text style={styles.trackButtonText}>Open details and track</Text>
                </Pressable>
              </View>
            ) : (
              <Text style={styles.mappingHint}>No local nutrition mapping found for this class.</Text>
            )}

            <Text style={[styles.sectionLabel, styles.top3Label]}>Top 3</Text>
            <View style={styles.top3Wrap}>
              {top3.map((item, index) => (
                <View key={`${item.label}-${index}`}>
                  <View style={styles.top3Row}>
                    <Text style={styles.top3Name}>{index + 1}. {item.label}</Text>
                    <Text style={styles.top3Pct}>{normalizeConfidence(item.confidence).toFixed(2)}%</Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.confidenceFill, { width: `${Math.max(2, normalizeConfidence(item.confidence))}%` }]} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#111111', letterSpacing: -0.4 },
  headerSub: { fontSize: 13, color: '#9CA3AF', marginTop: 1 },
  scroll: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 30 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 18,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#111111' },
  backendUrl: { marginTop: 8, fontSize: 13, color: '#6B7280' },
  backendInput: {
    marginTop: 10,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#111111',
  },
  backendRow: { marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusText: { fontSize: 13, color: '#6B7280' },
  online: { color: '#16A34A', fontWeight: '700' },
  offline: { color: '#DC2626', fontWeight: '700' },
  unknown: { color: '#6B7280', fontWeight: '700' },
  checkButton: {
    backgroundColor: '#111111',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 110,
    alignItems: 'center',
  },
  checkButtonText: { fontSize: 12, color: '#FFFFFF', fontWeight: '700' },
  uploadButton: {
    minHeight: 48, backgroundColor: '#111111', borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row', marginBottom: 14,
  },
  uploadButtonText: { marginLeft: 8, color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  previewImage: {
    borderRadius: 12, width: '100%', height: 220, backgroundColor: '#F3F4F6',
  },
  previewPlaceholder: {
    borderRadius: 12, width: '100%', height: 220,
    borderWidth: 1, borderStyle: 'dashed', borderColor: '#D1D5DB',
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#F9FAFB',
  },
  previewText: { fontSize: 13, color: '#9CA3AF' },
  classifyButton: {
    minHeight: 48, justifyContent: 'center', alignItems: 'center',
    borderRadius: 12, backgroundColor: '#111111', marginTop: 14,
  },
  classifyButtonDisabled: { backgroundColor: '#9CA3AF' },
  classifyButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  errorBox: {
    marginTop: 12, borderRadius: 12, borderWidth: 1, borderColor: '#FECACA',
    backgroundColor: '#FEF2F2', padding: 10, flexDirection: 'row', alignItems: 'flex-start', gap: 8,
  },
  errorText: { flex: 1, fontSize: 13, color: '#B91C1C', lineHeight: 18 },
  sectionLabel: {
    fontSize: 12, fontWeight: '700', color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.5,
  },
  prediction: { marginTop: 6, fontSize: 26, fontWeight: '800', color: '#111111', textTransform: 'capitalize' },
  predictionConfidence: { marginTop: 2, fontSize: 15, color: '#6B7280', fontWeight: '600' },
  top3Label: { marginTop: 14 },
  top3Wrap: { marginTop: 8, gap: 10 },
  top3Row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  top3Name: { fontSize: 14, fontWeight: '600', color: '#374151', textTransform: 'capitalize' },
  top3Pct: { fontSize: 13, color: '#6B7280', fontWeight: '600' },
  barTrack: { height: 8, borderRadius: 99, overflow: 'hidden', backgroundColor: '#F3F4F6' },
  confidenceFill: {
    minWidth: 8, height: '100%', borderRadius: 99, backgroundColor: '#111111',
  },
  macroCard: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    padding: 12,
    backgroundColor: '#FFFFFF',
  },
  macroGrid: {
    marginTop: 10,
    flexDirection: 'row',
    gap: 8,
  },
  macroItem: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  macroValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  macroLabel: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '600',
  },
  trackButton: {
    marginTop: 10,
    backgroundColor: '#111111',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  trackButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  mappingHint: {
    marginTop: 10,
    fontSize: 12,
    color: '#9CA3AF',
  },
});
