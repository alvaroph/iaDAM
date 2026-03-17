import { defineStore } from 'pinia';
import { ref, shallowRef } from 'vue';
import { TrainerService } from '../services/trainer.service';
import type { ModelVersionMeta } from '../types';

export const useTrainerStore = defineStore('trainer', () => {
  const isTraining = ref(false);
  const progress = ref(0);
  // shallowRef is critical here — model metadata must not be deeply proxied
  const lastModelMeta = shallowRef<ModelVersionMeta | null>(null);
  const error = ref<string | null>(null);
  const trainerService = new TrainerService();

  /**
   * Run the full bootstrap training pipeline.
   * Updates progress (0–1) via callback and sets lastModelMeta on success.
   */
  async function trainBootstrap(): Promise<void> {
    isTraining.value = true;
    progress.value = 0;
    error.value = null;
    try {
      lastModelMeta.value = await trainerService.trainFromBootstrap((p: number): void => {
        progress.value = p;
      });
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Training failed. Please retry.';
      throw e;
    } finally {
      isTraining.value = false;
    }
  }

  /**
   * Returns true if enough samples are present to start bootstrap training.
   */
  function canTrainBootstrap(): Promise<boolean> {
    return trainerService.canTrain('bootstrap');
  }

  /**
   * Returns the minimum number of total samples required.
   */
  function getMinimumRequired(): number {
    return trainerService.getMinimumSampleRequirement();
  }

  return {
    isTraining,
    progress,
    lastModelMeta,
    error,
    trainBootstrap,
    canTrainBootstrap,
    getMinimumRequired,
  };
});
