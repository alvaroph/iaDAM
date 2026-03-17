import { defineStore } from 'pinia';
import { ref } from 'vue';
import { ClassifierService } from '../services/classifier.service';
import type { ColorPrediction } from '../types';

export const useClassifierStore = defineStore('classifier', () => {
  const isReady = ref(false);
  const isLoading = ref(false);
  const lastPrediction = ref<ColorPrediction | null>(null);
  const error = ref<string | null>(null);

  // Service instance is NOT stored in reactive state to avoid Vue proxy wrapping
  const classifierService = new ClassifierService();

  /**
   * Initialize the classifier service and load the active model from IndexedDB.
   * Safe to call multiple times (idempotent).
   */
  async function initialize(): Promise<void> {
    if (isReady.value) return;
    isLoading.value = true;
    error.value = null;
    try {
      await classifierService.initialize();
      isReady.value = classifierService.isReady();
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : 'Failed to initialize classifier.';
      throw e;
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Classify the provided image source and update lastPrediction.
   * @param imageSource - Blob from camera capture, or HTMLVideoElement / HTMLCanvasElement
   */
  async function predict(
    imageSource: HTMLVideoElement | HTMLCanvasElement | Blob,
  ): Promise<void> {
    error.value = null;
    try {
      lastPrediction.value = await classifierService.predict(imageSource);
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : 'Classification failed. Please try again.';
      throw e;
    }
  }

  /**
   * Clear the last prediction result (e.g., after confirming or correcting).
   */
  function clearPrediction(): void {
    lastPrediction.value = null;
    error.value = null;
  }

  /**
   * Release TF.js model memory. Call when the classifier is no longer needed.
   */
  function dispose(): void {
    classifierService.dispose();
    isReady.value = false;
    lastPrediction.value = null;
  }

  return {
    isReady,
    isLoading,
    lastPrediction,
    error,
    initialize,
    predict,
    clearPrediction,
    dispose,
  };
});
