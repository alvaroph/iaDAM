import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { db } from '../../src/db';
import { CONFIG } from '../../src/config';
import type { ColorPrediction } from '../../src/types';

// Mock browser APIs
vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 224, height: 224 }));
vi.stubGlobal(
  'OffscreenCanvas',
  class MockOffscreenCanvas {
    getContext() {
      return {
        drawImage: vi.fn(),
        getImageData: vi.fn().mockReturnValue(
          new ImageData(new Uint8ClampedArray(224 * 224 * 4).fill(100), 224, 224),
        ),
      };
    }
  },
);

// Mock TF.js and mobilenet to avoid real model loading
const numClasses = CONFIG.COLOR_VOCABULARY.length;
const highConfidenceScores = new Float32Array(numClasses).fill(0.01);
highConfidenceScores[2] = 0.9; // 'yellow' (index 2) wins

const lowConfidenceScores = new Float32Array(numClasses).fill(1 / numClasses);

let mockScores = highConfidenceScores;

vi.mock('@tensorflow/tfjs', () => ({
  setBackend: vi.fn().mockResolvedValue(undefined),
  ready: vi.fn().mockResolvedValue(undefined),
  loadLayersModel: vi.fn().mockResolvedValue({
    predict: vi.fn().mockImplementation(() => ({
      data: vi.fn().mockImplementation(() => Promise.resolve(mockScores)),
      dispose: vi.fn(),
    })),
    dispose: vi.fn(),
  }),
  tidy: vi.fn((fn: () => unknown) => fn()),
  browser: { fromPixels: vi.fn().mockReturnValue({ dispose: vi.fn() }) },
  memory: vi.fn().mockReturnValue({ numTensors: 0 }),
}));

vi.mock('@tensorflow-models/mobilenet', () => ({
  load: vi.fn().mockResolvedValue({
    infer: vi.fn().mockReturnValue({ dispose: vi.fn() }),
  }),
}));

const { useClassifierStore } = await import('../../src/stores/classifier');

function createTestBlob(): Blob {
  return new Blob(['fake-image'], { type: 'image/jpeg' });
}

async function seedActiveModel(): Promise<void> {
  await db.modelMeta.put({
    id: 'marker-head-v1',
    isActive: true,
    trainedAt: Date.now(),
    sampleCount: 11,
    classLabels: [...CONFIG.COLOR_VOCABULARY],
  });
}

describe('Classification Integration Flow', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    setActivePinia(createPinia());
    await db.samples.clear();
    await db.modelMeta.clear();
    await db.bootstrap.clear();
    mockScores = highConfidenceScores;
  });

  it('initializes and predicts when active model exists in IndexedDB', async () => {
    await seedActiveModel();
    const store = useClassifierStore();

    await store.initialize();
    expect(store.isReady).toBe(true);

    await store.predict(createTestBlob());
    expect(store.lastPrediction).not.toBeNull();
  });

  it('returns a ColorPrediction with required shape', async () => {
    await seedActiveModel();
    const store = useClassifierStore();
    await store.initialize();
    await store.predict(createTestBlob());

    const prediction = store.lastPrediction as ColorPrediction;
    expect(prediction.predictedLabel).toBeTypeOf('string');
    expect(prediction.confidence).toBeGreaterThanOrEqual(0);
    expect(prediction.confidence).toBeLessThanOrEqual(1);
    expect(typeof prediction.isLowConfidence).toBe('boolean');
    expect(prediction.classifierType).toBe('mobilenet');
    expect(prediction.modelVersion).toBe('marker-head-v1');
  });

  it('sets isLowConfidence = false for high-confidence predictions', async () => {
    await seedActiveModel();
    mockScores = highConfidenceScores; // 'yellow' at 0.9

    const store = useClassifierStore();
    await store.initialize();
    await store.predict(createTestBlob());

    expect(store.lastPrediction?.isLowConfidence).toBe(false);
  });

  it('sets isLowConfidence = true when all scores are below threshold', async () => {
    await seedActiveModel();
    mockScores = lowConfidenceScores; // uniform ~0.09 each

    const store = useClassifierStore();
    await store.initialize();
    await store.predict(createTestBlob());

    expect(store.lastPrediction?.isLowConfidence).toBe(true);
  });

  it('uses histogram fallback when no model is in IndexedDB', async () => {
    // Seed a sample so histogram can predict
    await db.samples.add({
      label: 'red',
      imageBlob: createTestBlob(),
      capturedAt: Date.now(),
      phase: 'bootstrap',
    });

    const store = useClassifierStore();
    await store.initialize();

    await store.predict(createTestBlob());

    expect(store.lastPrediction?.classifierType).toBe('histogram');
  });

  it('clearPrediction() resets lastPrediction after a prediction', async () => {
    await seedActiveModel();
    const store = useClassifierStore();
    await store.initialize();
    await store.predict(createTestBlob());

    expect(store.lastPrediction).not.toBeNull();
    store.clearPrediction();
    expect(store.lastPrediction).toBeNull();
  });
});
