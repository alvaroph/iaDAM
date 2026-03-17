import { db } from '../db';
import type { TrainingSample, BootstrapSessionState } from '../types';
import { StorageQuotaError, SampleNotFoundError } from '../types';
import { CONFIG } from '../config';

export interface SampleFilter {
  label?: string;
  phase?: 'bootstrap' | 'correction';
}

export class StorageService {
  /**
   * Save a new training sample to the database.
   * Throws StorageQuotaError if the storage quota is exceeded.
   */
  async saveSample(imageBlob: Blob, label: string, phase: 'bootstrap' | 'correction'): Promise<number> {
    try {
      const id = await db.samples.add({
        imageBlob,
        label,
        capturedAt: Date.now(),
        phase,
      });
      return id as number;
    } catch (err) {
      const error = err as Error;
      if (error.name === 'QuotaExceededError' || error.message?.includes('quota')) {
        throw new StorageQuotaError('Device storage is full. Free space and try again.');
      }
      throw err;
    }
  }

  /**
   * Delete a training sample by id.
   * Throws SampleNotFoundError if the sample does not exist.
   */
  async deleteSample(id: number): Promise<void> {
    const existing = await db.samples.get(id);
    if (!existing) {
      throw new SampleNotFoundError(id);
    }
    await db.samples.delete(id);
  }

  /**
   * Retrieve samples with an optional label/phase filter.
   */
  async getSamples(filter?: SampleFilter): Promise<TrainingSample[]> {
    if (!filter) {
      return db.samples.toArray();
    }

    let collection = db.samples.toCollection();

    if (filter.label !== undefined && filter.phase !== undefined) {
      collection = db.samples
        .where('label')
        .equals(filter.label)
        .and((s) => s.phase === filter.phase);
    } else if (filter.label !== undefined) {
      collection = db.samples.where('label').equals(filter.label);
    } else if (filter.phase !== undefined) {
      collection = db.samples.where('phase').equals(filter.phase);
    }

    return collection.toArray();
  }

  /**
   * Get a count of samples grouped by label.
   */
  async getSampleCountsByLabel(): Promise<Record<string, number>> {
    const samples = await db.samples.toArray();
    const counts: Record<string, number> = {};

    for (const sample of samples) {
      counts[sample.label] = (counts[sample.label] ?? 0) + 1;
    }

    return counts;
  }

  /**
   * Get the total number of stored samples.
   */
  async getTotalSampleCount(): Promise<number> {
    return db.samples.count();
  }

  /**
   * Get or create the singleton bootstrap session record.
   */
  async getBootstrapSession(): Promise<BootstrapSessionState> {
    const existing = await db.bootstrap.get(1);
    if (existing) {
      return existing;
    }

    const minimumRequired = CONFIG.BOOTSTRAP_MIN_SAMPLES_PER_CLASS * CONFIG.COLOR_VOCABULARY.length;
    const newSession: BootstrapSessionState = {
      id: 1,
      isComplete: false,
      samplesCollected: 0,
      minimumRequired,
      startedAt: Date.now(),
    };
    await db.bootstrap.put(newSession);
    return newSession;
  }

  /**
   * Partially update the bootstrap session record.
   */
  async updateBootstrapSession(patch: Partial<Omit<BootstrapSessionState, 'id'>>): Promise<void> {
    await db.bootstrap.update(1, patch as Partial<BootstrapSessionState>);
  }

  /**
   * Request persistent storage from the browser.
   */
  async requestPersistentStorage(): Promise<boolean> {
    if (navigator.storage && navigator.storage.persist) {
      return navigator.storage.persist();
    }
    return false;
  }
}
