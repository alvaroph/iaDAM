import { describe, it, expect, beforeEach, vi } from 'vitest';
import { db } from '../../../src/db';

// Mock browser APIs unavailable in jsdom
const pixelData = new Uint8ClampedArray(224 * 224 * 4).fill(128);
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

// Import AFTER stubbing globals so the service uses the mocked versions
const { HistogramService } = await import('../../../src/services/histogram.service');

function createTestBlob(color = 'ff0000'): Blob {
  void color;
  return new Blob(['fake-image-data'], { type: 'image/jpeg' });
}

describe('HistogramService', () => {
  let service: InstanceType<typeof HistogramService>;

  beforeEach(async () => {
    service = new HistogramService();
    await db.samples.clear();
    await db.modelMeta.clear();
    await db.bootstrap.clear();
  });

  describe('canPredict()', () => {
    it('returns false when no samples exist', async () => {
      const result = await service.canPredict();
      expect(result).toBe(false);
    });

    it('returns true when at least one sample exists', async () => {
      await db.samples.add({
        label: 'red',
        imageBlob: createTestBlob(),
        capturedAt: Date.now(),
        phase: 'bootstrap',
      });
      const result = await service.canPredict();
      expect(result).toBe(true);
    });
  });

  describe('predict()', () => {
    it('throws NoReferenceSamplesError when no samples exist', async () => {
      const { NoReferenceSamplesError } = await import('../../../src/types');
      await expect(service.predict(createTestBlob())).rejects.toThrow(
        NoReferenceSamplesError,
      );
    });

    it('returns classifierType "histogram" after predicting', async () => {
      await db.samples.add({
        label: 'red',
        imageBlob: createTestBlob(),
        capturedAt: Date.now(),
        phase: 'bootstrap',
      });
      await db.samples.add({
        label: 'blue',
        imageBlob: createTestBlob(),
        capturedAt: Date.now(),
        phase: 'bootstrap',
      });

      const result = await service.predict(createTestBlob());

      expect(result.classifierType).toBe('histogram');
    });

    it('returns confidence in the [0, 1] range', async () => {
      await db.samples.add({
        label: 'green',
        imageBlob: createTestBlob(),
        capturedAt: Date.now(),
        phase: 'bootstrap',
      });

      const result = await service.predict(createTestBlob());

      expect(result.confidence).toBeGreaterThanOrEqual(0);
      expect(result.confidence).toBeLessThanOrEqual(1);
    });

    it('returns a predictedLabel that matches a stored label', async () => {
      await db.samples.add({
        label: 'yellow',
        imageBlob: createTestBlob(),
        capturedAt: Date.now(),
        phase: 'bootstrap',
      });
      await db.samples.add({
        label: 'purple',
        imageBlob: createTestBlob(),
        capturedAt: Date.now(),
        phase: 'bootstrap',
      });

      const result = await service.predict(createTestBlob());

      expect(['yellow', 'purple']).toContain(result.predictedLabel);
    });

    it('returns allScores for each stored label', async () => {
      await db.samples.add({
        label: 'black',
        imageBlob: createTestBlob(),
        capturedAt: Date.now(),
        phase: 'bootstrap',
      });
      await db.samples.add({
        label: 'white',
        imageBlob: createTestBlob(),
        capturedAt: Date.now(),
        phase: 'bootstrap',
      });

      const result = await service.predict(createTestBlob());

      expect(result.allScores).toHaveProperty('black');
      expect(result.allScores).toHaveProperty('white');
    });
  });
});
