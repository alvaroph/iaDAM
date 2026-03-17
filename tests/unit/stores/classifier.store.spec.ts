import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import type { ColorPrediction } from '../../../src/types';
import { CONFIG } from '../../../src/config';

// Mock ClassifierService before importing the store
const mockInitialize = vi.fn().mockResolvedValue(undefined);
const mockPredict = vi.fn();
const mockIsReady = vi.fn().mockReturnValue(false);
const mockDispose = vi.fn();

vi.mock('../../../src/services/classifier.service', () => ({
  // Use a regular function (not arrow) so `new ClassifierService()` works as a constructor
  ClassifierService: vi.fn().mockImplementation(function () {
    return {
      initialize: mockInitialize,
      predict: mockPredict,
      isReady: mockIsReady,
      dispose: mockDispose,
      confidenceThreshold: CONFIG.CONFIDENCE_THRESHOLD,
    };
  }),
}));

const { useClassifierStore } = await import('../../../src/stores/classifier');

function makePrediction(overrides: Partial<ColorPrediction> = {}): ColorPrediction {
  return {
    predictedLabel: 'red',
    confidence: 0.85,
    isLowConfidence: false,
    allScores: { red: 0.85, blue: 0.05 },
    modelVersion: 'marker-head-v1',
    classifierType: 'mobilenet',
    ...overrides,
  };
}

describe('classifier store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    mockIsReady.mockReturnValue(false);
    mockInitialize.mockResolvedValue(undefined);
  });

  describe('initial state', () => {
    it('starts with isReady = false', () => {
      const store = useClassifierStore();
      expect(store.isReady).toBe(false);
    });

    it('starts with lastPrediction = null', () => {
      const store = useClassifierStore();
      expect(store.lastPrediction).toBeNull();
    });

    it('starts with error = null', () => {
      const store = useClassifierStore();
      expect(store.error).toBeNull();
    });
  });

  describe('initialize()', () => {
    it('calls classifierService.initialize()', async () => {
      mockIsReady.mockReturnValue(true);
      const store = useClassifierStore();
      await store.initialize();
      expect(mockInitialize).toHaveBeenCalledOnce();
    });

    it('sets isReady based on service.isReady() after initialization', async () => {
      mockIsReady.mockReturnValue(true);
      const store = useClassifierStore();
      await store.initialize();
      expect(store.isReady).toBe(true);
    });

    it('is idempotent — does not call service.initialize() twice', async () => {
      mockIsReady.mockReturnValue(true);
      const store = useClassifierStore();
      await store.initialize();
      await store.initialize(); // second call should be skipped
      expect(mockInitialize).toHaveBeenCalledOnce();
    });

    it('sets isLoading to false after completion', async () => {
      mockIsReady.mockReturnValue(true);
      const store = useClassifierStore();
      await store.initialize();
      expect(store.isLoading).toBe(false);
    });

    it('sets error when service.initialize() throws', async () => {
      mockInitialize.mockRejectedValueOnce(new Error('Load failed'));
      const store = useClassifierStore();
      await expect(store.initialize()).rejects.toThrow('Load failed');
      expect(store.error).toBe('Load failed');
      expect(store.isLoading).toBe(false);
    });
  });

  describe('predict()', () => {
    beforeEach(() => {
      mockIsReady.mockReturnValue(true);
    });

    it('delegates to classifierService.predict() and updates lastPrediction', async () => {
      const prediction = makePrediction();
      mockPredict.mockResolvedValueOnce(prediction);
      const store = useClassifierStore();
      const blob = new Blob(['fake'], { type: 'image/jpeg' });
      await store.predict(blob);
      expect(mockPredict).toHaveBeenCalledWith(blob);
      expect(store.lastPrediction).toEqual(prediction);
    });

    it('sets error and rethrows when predict() fails', async () => {
      mockPredict.mockRejectedValueOnce(new Error('Inference error'));
      const store = useClassifierStore();
      const blob = new Blob(['fake'], { type: 'image/jpeg' });
      await expect(store.predict(blob)).rejects.toThrow('Inference error');
      expect(store.error).toBe('Inference error');
    });
  });

  describe('clearPrediction()', () => {
    it('resets lastPrediction and error to null', async () => {
      const prediction = makePrediction();
      mockPredict.mockResolvedValueOnce(prediction);
      const store = useClassifierStore();
      const blob = new Blob(['fake'], { type: 'image/jpeg' });
      await store.predict(blob);
      expect(store.lastPrediction).not.toBeNull();

      store.clearPrediction();
      expect(store.lastPrediction).toBeNull();
      expect(store.error).toBeNull();
    });
  });

  describe('dispose()', () => {
    it('calls classifierService.dispose() and resets isReady', async () => {
      mockIsReady.mockReturnValue(true);
      const store = useClassifierStore();
      await store.initialize();
      expect(store.isReady).toBe(true);

      store.dispose();
      expect(mockDispose).toHaveBeenCalledOnce();
      expect(store.isReady).toBe(false);
    });
  });
});
