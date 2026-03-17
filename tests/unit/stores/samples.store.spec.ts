import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useSamplesStore } from '../../../src/stores/samples';
import { db } from '../../../src/db';

// fake-indexeddb/auto is imported in tests/setup.ts

function createTestBlob(): Blob {
  return new Blob(['fake-image-data'], { type: 'image/jpeg' });
}

describe('useSamplesStore', () => {
  beforeEach(async () => {
    setActivePinia(createPinia());
    // Clear all DB tables for test isolation
    await db.samples.clear();
    await db.modelMeta.clear();
    await db.bootstrap.clear();
  });

  describe('loadBootstrapSession()', () => {
    it('should load the session into store state', async () => {
      const store = useSamplesStore();
      expect(store.bootstrapSession).toBeNull();
      await store.loadBootstrapSession();
      expect(store.bootstrapSession).not.toBeNull();
      expect(store.bootstrapSession?.id).toBe(1);
    });

    it('should populate sampleCounts', async () => {
      // Pre-seed a sample directly
      await db.samples.add({
        imageBlob: createTestBlob(),
        label: 'red',
        capturedAt: Date.now(),
        phase: 'bootstrap',
      });
      const store = useSamplesStore();
      await store.loadBootstrapSession();
      expect(store.sampleCounts['red']).toBe(1);
    });
  });

  describe('addSample()', () => {
    it('should increment the count for the given label', async () => {
      const store = useSamplesStore();
      await store.loadBootstrapSession();
      expect(store.sampleCounts['red']).toBeUndefined();

      await store.addSample(createTestBlob(), 'red', 'bootstrap');
      expect(store.sampleCounts['red']).toBe(1);

      await store.addSample(createTestBlob(), 'red', 'bootstrap');
      expect(store.sampleCounts['red']).toBe(2);
    });

    it('should update totalSamples computed property', async () => {
      const store = useSamplesStore();
      await store.loadBootstrapSession();
      expect(store.totalSamples).toBe(0);

      await store.addSample(createTestBlob(), 'blue', 'bootstrap');
      await store.addSample(createTestBlob(), 'red', 'bootstrap');
      expect(store.totalSamples).toBe(2);
    });

    it('should update samplesCollected on the bootstrap session', async () => {
      const store = useSamplesStore();
      await store.loadBootstrapSession();
      await store.addSample(createTestBlob(), 'green', 'bootstrap');
      expect(store.bootstrapSession?.samplesCollected).toBe(1);
    });
  });

  describe('removeSample()', () => {
    it('should decrement the count after removal', async () => {
      const store = useSamplesStore();
      await store.loadBootstrapSession();
      await store.addSample(createTestBlob(), 'red', 'bootstrap');
      await store.addSample(createTestBlob(), 'red', 'bootstrap');
      expect(store.sampleCounts['red']).toBe(2);

      const samples = await db.samples.toArray();
      await store.removeSample(samples[0].id!);
      expect(store.sampleCounts['red']).toBe(1);
    });

    it('should reduce totalSamples', async () => {
      const store = useSamplesStore();
      await store.loadBootstrapSession();
      await store.addSample(createTestBlob(), 'blue', 'bootstrap');
      expect(store.totalSamples).toBe(1);

      const samples = await db.samples.toArray();
      await store.removeSample(samples[0].id!);
      expect(store.totalSamples).toBe(0);
    });
  });

  describe('markBootstrapComplete()', () => {
    it('should set isBootstrapComplete to true', async () => {
      const store = useSamplesStore();
      await store.loadBootstrapSession();
      expect(store.isBootstrapComplete).toBe(false);

      await store.markBootstrapComplete();
      expect(store.isBootstrapComplete).toBe(true);
    });

    it('should set completedAt on the session', async () => {
      const store = useSamplesStore();
      await store.loadBootstrapSession();
      const before = Date.now();
      await store.markBootstrapComplete();
      const after = Date.now();

      expect(store.bootstrapSession?.completedAt).toBeGreaterThanOrEqual(before);
      expect(store.bootstrapSession?.completedAt).toBeLessThanOrEqual(after);
    });
  });
});
