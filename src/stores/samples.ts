import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { StorageService } from '../services/storage.service';
import type { BootstrapSessionState } from '../types';

export const useSamplesStore = defineStore('samples', () => {
  const bootstrapSession = ref<BootstrapSessionState | null>(null);
  const sampleCounts = ref<Record<string, number>>({});
  const storageService = new StorageService();

  const isBootstrapComplete = computed((): boolean => bootstrapSession.value?.isComplete ?? false);

  const totalSamples = computed((): number =>
    Object.values(sampleCounts.value).reduce((a, b) => a + b, 0)
  );

  /**
   * Load the bootstrap session from storage and refresh sample counts.
   */
  async function loadBootstrapSession(): Promise<void> {
    bootstrapSession.value = await storageService.getBootstrapSession();
    sampleCounts.value = await storageService.getSampleCountsByLabel();
  }

  /**
   * Add a new sample, persist it, and refresh counts.
   */
  async function addSample(imageBlob: Blob, label: string, phase: 'bootstrap' | 'correction'): Promise<void> {
    await storageService.saveSample(imageBlob, label, phase);
    sampleCounts.value = await storageService.getSampleCountsByLabel();

    // Update the samplesCollected count on the session
    const currentCount = await storageService.getTotalSampleCount();
    await storageService.updateBootstrapSession({ samplesCollected: currentCount });
    if (bootstrapSession.value) {
      bootstrapSession.value = { ...bootstrapSession.value, samplesCollected: currentCount };
    }
  }

  /**
   * Remove a sample by id and refresh counts.
   */
  async function removeSample(id: number): Promise<void> {
    await storageService.deleteSample(id);
    sampleCounts.value = await storageService.getSampleCountsByLabel();

    const currentCount = await storageService.getTotalSampleCount();
    await storageService.updateBootstrapSession({ samplesCollected: currentCount });
    if (bootstrapSession.value) {
      bootstrapSession.value = { ...bootstrapSession.value, samplesCollected: currentCount };
    }
  }

  /**
   * Mark the bootstrap phase as complete and persist the change.
   */
  async function markBootstrapComplete(): Promise<void> {
    await storageService.updateBootstrapSession({
      isComplete: true,
      completedAt: Date.now(),
    });
    if (bootstrapSession.value) {
      bootstrapSession.value = {
        ...bootstrapSession.value,
        isComplete: true,
        completedAt: Date.now(),
      };
    }
  }

  return {
    bootstrapSession,
    sampleCounts,
    isBootstrapComplete,
    totalSamples,
    loadBootstrapSession,
    addSample,
    removeSample,
    markBootstrapComplete,
  };
});
