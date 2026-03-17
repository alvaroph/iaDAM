import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useSamplesStore } from '../../src/stores/samples';
import { db } from '../../src/db';
import { CONFIG } from '../../src/config';

// fake-indexeddb/auto is imported in tests/setup.ts

function createTestBlob(): Blob {
  return new Blob(['fake-image-data'], { type: 'image/jpeg' });
}

describe('Onboarding Integration Flow', () => {
  beforeEach(async () => {
    setActivePinia(createPinia());
    await db.samples.clear();
    await db.modelMeta.clear();
    await db.bootstrap.clear();
  });

  it('should start with an empty database (fresh install)', async () => {
    const store = useSamplesStore();
    await store.loadBootstrapSession();

    expect(store.totalSamples).toBe(0);
    expect(store.isBootstrapComplete).toBe(false);
    expect(store.bootstrapSession?.samplesCollected).toBe(0);
  });

  it('should track progress as samples are added', async () => {
    const store = useSamplesStore();
    await store.loadBootstrapSession();

    const colors = CONFIG.COLOR_VOCABULARY as unknown as string[];

    // Add 5 samples across different colors
    for (let i = 0; i < 5; i++) {
      await store.addSample(createTestBlob(), colors[i % colors.length], 'bootstrap');
    }

    expect(store.totalSamples).toBe(5);
    expect(store.bootstrapSession?.samplesCollected).toBe(5);
    expect(store.isBootstrapComplete).toBe(false);
  });

  it('should reach samplesCollected === 15 after 15 adds', async () => {
    const store = useSamplesStore();
    await store.loadBootstrapSession();

    const colors = CONFIG.COLOR_VOCABULARY as unknown as string[];

    for (let i = 0; i < 15; i++) {
      await store.addSample(createTestBlob(), colors[i % colors.length], 'bootstrap');
    }

    expect(store.bootstrapSession?.samplesCollected).toBe(15);
    expect(store.totalSamples).toBe(15);
  });

  it('should set isBootstrapComplete to true after markBootstrapComplete()', async () => {
    const store = useSamplesStore();
    await store.loadBootstrapSession();

    const colors = CONFIG.COLOR_VOCABULARY as unknown as string[];

    for (let i = 0; i < 15; i++) {
      await store.addSample(createTestBlob(), colors[i % colors.length], 'bootstrap');
    }

    expect(store.isBootstrapComplete).toBe(false);
    await store.markBootstrapComplete();
    expect(store.isBootstrapComplete).toBe(true);
  });

  it('should persist isComplete in the database across store instances', async () => {
    // Simulate first store instance completing onboarding
    const store1 = useSamplesStore();
    await store1.loadBootstrapSession();
    await store1.markBootstrapComplete();
    expect(store1.isBootstrapComplete).toBe(true);

    // Simulate a fresh Pinia (app restart) reading from the same IndexedDB
    setActivePinia(createPinia());
    const store2 = useSamplesStore();
    await store2.loadBootstrapSession();
    expect(store2.isBootstrapComplete).toBe(true);
  });

  it('should correctly count samples per label', async () => {
    const store = useSamplesStore();
    await store.loadBootstrapSession();

    await store.addSample(createTestBlob(), 'red', 'bootstrap');
    await store.addSample(createTestBlob(), 'red', 'bootstrap');
    await store.addSample(createTestBlob(), 'blue', 'bootstrap');

    expect(store.sampleCounts['red']).toBe(2);
    expect(store.sampleCounts['blue']).toBe(1);
    expect(store.totalSamples).toBe(3);
  });

  it('should allow removing a sample and updating totals', async () => {
    const store = useSamplesStore();
    await store.loadBootstrapSession();

    await store.addSample(createTestBlob(), 'green', 'bootstrap');
    await store.addSample(createTestBlob(), 'green', 'bootstrap');
    expect(store.totalSamples).toBe(2);

    const samples = await db.samples.toArray();
    await store.removeSample(samples[0].id!);
    expect(store.totalSamples).toBe(1);
    expect(store.sampleCounts['green']).toBe(1);
  });
});
