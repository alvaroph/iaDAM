import { describe, it, expect, beforeEach } from 'vitest';
import { StorageService } from '../../../src/services/storage.service';
import { SampleNotFoundError } from '../../../src/types';
import { db } from '../../../src/db';

// fake-indexeddb/auto is imported in tests/setup.ts and patches IndexedDB globally

function createTestBlob(): Blob {
  return new Blob(['fake-image-data'], { type: 'image/jpeg' });
}

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(async () => {
    service = new StorageService();
    // Clear all tables before each test
    await db.samples.clear();
    await db.modelMeta.clear();
    await db.bootstrap.clear();
  });

  describe('saveSample()', () => {
    it('should return a numeric id after saving', async () => {
      const blob = createTestBlob();
      const id = await service.saveSample(blob, 'red', 'bootstrap');
      expect(typeof id).toBe('number');
      expect(id).toBeGreaterThan(0);
    });

    it('should persist the sample so it can be retrieved', async () => {
      const blob = createTestBlob();
      const id = await service.saveSample(blob, 'blue', 'correction');
      const samples = await service.getSamples();
      const saved = samples.find((s) => s.id === id);
      expect(saved).toBeDefined();
      expect(saved?.label).toBe('blue');
      expect(saved?.phase).toBe('correction');
    });
  });

  describe('deleteSample()', () => {
    it('should remove a sample from the database', async () => {
      const blob = createTestBlob();
      const id = await service.saveSample(blob, 'green', 'bootstrap');
      await service.deleteSample(id);
      const samples = await service.getSamples();
      expect(samples.find((s) => s.id === id)).toBeUndefined();
    });

    it('should throw SampleNotFoundError when deleting unknown id', async () => {
      await expect(service.deleteSample(999999)).rejects.toThrow(SampleNotFoundError);
    });
  });

  describe('getSamples()', () => {
    beforeEach(async () => {
      await service.saveSample(createTestBlob(), 'red', 'bootstrap');
      await service.saveSample(createTestBlob(), 'red', 'correction');
      await service.saveSample(createTestBlob(), 'blue', 'bootstrap');
    });

    it('should return all samples when no filter is provided', async () => {
      const samples = await service.getSamples();
      expect(samples.length).toBe(3);
    });

    it('should filter by label', async () => {
      const samples = await service.getSamples({ label: 'red' });
      expect(samples.length).toBe(2);
      expect(samples.every((s) => s.label === 'red')).toBe(true);
    });

    it('should filter by phase', async () => {
      const samples = await service.getSamples({ phase: 'correction' });
      expect(samples.length).toBe(1);
      expect(samples[0].label).toBe('red');
    });

    it('should filter by both label and phase', async () => {
      const samples = await service.getSamples({ label: 'red', phase: 'bootstrap' });
      expect(samples.length).toBe(1);
    });
  });

  describe('getSampleCountsByLabel()', () => {
    it('should return correct counts per label', async () => {
      await service.saveSample(createTestBlob(), 'red', 'bootstrap');
      await service.saveSample(createTestBlob(), 'red', 'bootstrap');
      await service.saveSample(createTestBlob(), 'blue', 'bootstrap');

      const counts = await service.getSampleCountsByLabel();
      expect(counts['red']).toBe(2);
      expect(counts['blue']).toBe(1);
      expect(counts['green']).toBeUndefined();
    });

    it('should return an empty object when no samples exist', async () => {
      const counts = await service.getSampleCountsByLabel();
      expect(Object.keys(counts).length).toBe(0);
    });
  });

  describe('getBootstrapSession()', () => {
    it('should create a new session on first call', async () => {
      const session = await service.getBootstrapSession();
      expect(session.id).toBe(1);
      expect(session.isComplete).toBe(false);
      expect(session.samplesCollected).toBe(0);
    });

    it('should return the same singleton on subsequent calls', async () => {
      const session1 = await service.getBootstrapSession();
      const session2 = await service.getBootstrapSession();
      expect(session1.id).toBe(session2.id);
      expect(session1.startedAt).toBe(session2.startedAt);
    });
  });

  describe('updateBootstrapSession()', () => {
    it('should patch the session with provided fields', async () => {
      await service.getBootstrapSession();
      await service.updateBootstrapSession({ samplesCollected: 5 });
      const session = await service.getBootstrapSession();
      expect(session.samplesCollected).toBe(5);
    });

    it('should set isComplete to true', async () => {
      await service.getBootstrapSession();
      await service.updateBootstrapSession({ isComplete: true });
      const session = await service.getBootstrapSession();
      expect(session.isComplete).toBe(true);
    });

    it('should preserve unpatched fields', async () => {
      const original = await service.getBootstrapSession();
      await service.updateBootstrapSession({ samplesCollected: 10 });
      const updated = await service.getBootstrapSession();
      expect(updated.startedAt).toBe(original.startedAt);
      expect(updated.minimumRequired).toBe(original.minimumRequired);
    });
  });
});
