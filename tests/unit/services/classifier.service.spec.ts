import { describe, it, expect, beforeEach, vi } from 'vitest';
import { db } from '../../../src/db';
import { ClassifierNotReadyError } from '../../../src/types';
import { CONFIG } from '../../../src/config';

// Mock browser APIs unavailable in jsdom
const pixelData = new Uint8ClampedArray(224 * 224 * 4).fill(100);
const mockImageData = new ImageData(pixelData, 224, 224);

vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 224, height: 224 }));
vi.stubGlobal(
  'OffscreenCanvas',
  class MockOffscreenCanvas {
    getContext() {
      return {
        drawImage: vi.fn(),
        getImageData: vi.fn().mockReturnValue(mockImageData),
      };
    }
  },
);

// Scores with 'red' (index 0) having highest confidence = 0.85
const numClasses = CONFIG.COLOR_VOCABULARY.length;
const mockScores = new Float32Array(numClasses).fill(0.01);
mockScores[0] = 0.85; // 'red' wins

const mockPredTensor = {
  data: vi.fn().mockResolvedValue(mockScores),
  dispose: vi.fn(),
};
const mockHeadModel = {
  predict: vi.fn().mockReturnValue(mockPredTensor),
  dispose: vi.fn(),
};
const mockMobileNet = {
  infer: vi.fn().mockReturnValue({ dispose: vi.fn() }),
};

vi.mock('@tensorflow/tfjs', () => ({
  setBackend: vi.fn().mockResolvedValue(undefined),
  ready: vi.fn().mockResolvedValue(undefined),
  loadLayersModel: vi.fn().mockResolvedValue(mockHeadModel),
  tidy: vi.fn((fn: () => unknown) => fn()),
  browser: {
    fromPixels: vi.fn().mockReturnValue({ dispose: vi.fn() }),
  },
  memory: vi.fn().mockReturnValue({ numTensors: 5 }),
}));

vi.mock('@tensorflow-models/mobilenet', () => ({
  load: vi.fn().mockResolvedValue(mockMobileNet),
}));

const { ClassifierService } = await import('../../../src/services/classifier.service');

function createTestBlob(): Blob {
  return new Blob(['fake'], { type: 'image/jpeg' });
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

describe('ClassifierService', () => {
  let service: InstanceType<typeof ClassifierService>;

  beforeEach(async () => {
    vi.clearAllMocks();
    service = new ClassifierService();
    await db.samples.clear();
    await db.modelMeta.clear();
    await db.bootstrap.clear();
    // Re-set mockScores after clearAllMocks
    mockScores.fill(0.01);
    mockScores[0] = 0.85;
    mockPredTensor.data.mockResolvedValue(mockScores);
    mockHeadModel.predict.mockReturnValue(mockPredTensor);
  });

  describe('before initialize()', () => {
    it('throws ClassifierNotReadyError when predict() is called before initialize()', async () => {
      await expect(service.predict(createTestBlob())).rejects.toThrow(
        ClassifierNotReadyError,
      );
    });

    it('isReady() returns false before initialize()', () => {
      expect(service.isReady()).toBe(false);
    });
  });

  describe('initialize() with no model in IndexedDB', () => {
    it('completes without error when no active model exists', async () => {
      await expect(service.initialize()).resolves.toBeUndefined();
    });

    it('isReady() returns true after initialize()', async () => {
      await service.initialize();
      expect(service.isReady()).toBe(true);
    });

    it('is idempotent — calling initialize() twice does not throw', async () => {
      await service.initialize();
      await expect(service.initialize()).resolves.toBeUndefined();
    });
  });

  describe('initialize() with active model in IndexedDB', () => {
    beforeEach(async () => {
      await seedActiveModel();
    });

    it('loads TF.js and the model from IndexedDB', async () => {
      const { loadLayersModel } = await import('@tensorflow/tfjs');
      await service.initialize();
      expect(loadLayersModel).toHaveBeenCalledWith('indexeddb://marker-head-v1');
    });

    it('isReady() returns true after initialization with a model', async () => {
      await service.initialize();
      expect(service.isReady()).toBe(true);
    });
  });

  describe('predict() with active model', () => {
    beforeEach(async () => {
      await seedActiveModel();
      await service.initialize();
    });

    it('returns a ColorPrediction with all required fields', async () => {
      const result = await service.predict(createTestBlob());

      expect(result).toMatchObject({
        predictedLabel: expect.any(String),
        confidence: expect.any(Number),
        isLowConfidence: expect.any(Boolean),
        allScores: expect.any(Object),
        modelVersion: expect.any(String),
        classifierType: 'mobilenet',
      });
    });

    it('picks the label with the highest softmax score', async () => {
      const result = await service.predict(createTestBlob());
      expect(result.predictedLabel).toBe('red'); // index 0, score 0.85
    });

    it('sets isLowConfidence to false when confidence >= threshold', async () => {
      const result = await service.predict(createTestBlob());
      expect(result.confidence).toBeCloseTo(0.85, 2);
      expect(result.isLowConfidence).toBe(false); // ~0.85 >= 0.70
    });

    it('sets isLowConfidence to true when confidence < threshold', async () => {
      // All scores below threshold
      const lowScores = new Float32Array(numClasses).fill(1 / numClasses);
      mockPredTensor.data.mockResolvedValue(lowScores);

      const result = await service.predict(createTestBlob());
      expect(result.isLowConfidence).toBe(true);
    });

    it('returns allScores for all color vocabulary labels', async () => {
      const result = await service.predict(createTestBlob());
      for (const label of CONFIG.COLOR_VOCABULARY) {
        expect(result.allScores).toHaveProperty(label);
      }
    });

    it('sets modelVersion from the active model metadata', async () => {
      const result = await service.predict(createTestBlob());
      expect(result.modelVersion).toBe('marker-head-v1');
    });
  });

  describe('dispose()', () => {
    it('sets isReady to false after dispose()', async () => {
      await seedActiveModel();
      await service.initialize();
      expect(service.isReady()).toBe(true);

      service.dispose();
      expect(service.isReady()).toBe(false);
    });
  });
});
