<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import CameraCapture from '../components/camera/CameraCapture.vue';
import PredictionResult from '../components/classification/PredictionResult.vue';
import LowConfidencePrompt from '../components/classification/LowConfidencePrompt.vue';
import ColorPicker from '../components/correction/ColorPicker.vue';
import { useClassifierStore } from '../stores/classifier';
import { useSamplesStore } from '../stores/samples';

const classifierStore = useClassifierStore();
const samplesStore = useSamplesStore();

const capturedBlob = ref<Blob | null>(null);
const isInitializing = ref(false);
const isPredicting = ref(false);
const showCorrection = ref(false);
const confirmationMessage = ref<string | null>(null);
const initError = ref<string | null>(null);

onMounted(async () => {
  isInitializing.value = true;
  initError.value = null;
  try {
    await classifierStore.initialize();
  } catch {
    initError.value = 'Failed to load classifier. Please reload the page.';
  } finally {
    isInitializing.value = false;
  }
});

onUnmounted(() => {
  classifierStore.clearPrediction();
});

async function onCapture(blob: Blob): Promise<void> {
  capturedBlob.value = blob;
  showCorrection.value = false;
  confirmationMessage.value = null;
  classifierStore.clearPrediction();
  isPredicting.value = true;
  try {
    await classifierStore.predict(blob);
  } catch {
    // error is surfaced via classifierStore.error
  } finally {
    isPredicting.value = false;
  }
}

async function onConfirm(): Promise<void> {
  if (!capturedBlob.value || !classifierStore.lastPrediction) return;
  const label = classifierStore.lastPrediction.predictedLabel;
  await samplesStore.addSample(capturedBlob.value, label, 'correction');
  confirmationMessage.value = `Confirmed as "${label}" — sample saved.`;
  classifierStore.clearPrediction();
  capturedBlob.value = null;
}

function onCorrect(): void {
  showCorrection.value = true;
  classifierStore.clearPrediction();
}

async function onColorSelected(color: string): Promise<void> {
  if (!capturedBlob.value) return;
  await samplesStore.addSample(capturedBlob.value, color, 'correction');
  confirmationMessage.value = `Corrected to "${color}" — sample saved.`;
  showCorrection.value = false;
  capturedBlob.value = null;
}

function reset(): void {
  capturedBlob.value = null;
  showCorrection.value = false;
  confirmationMessage.value = null;
  classifierStore.clearPrediction();
}
</script>

<template>
  <main class="classify-view animated-gradient">
    <header class="classify-header">
      <h1 class="title neon-text">Identify Marker</h1>
      <p class="subtitle">Point at a marker and capture a photo to classify its color.</p>
    </header>

    <!-- Initializing indicator -->
    <div v-if="isInitializing" class="status-card gradient-card" aria-live="polite">
      <p class="status-text">Loading classifier…</p>
    </div>

    <!-- Init error -->
    <div v-else-if="initError" class="error-card" role="alert">
      <p>{{ initError }}</p>
    </div>

    <!-- Main flow -->
    <template v-else>
      <!-- Camera -->
      <section class="camera-section" aria-label="Camera capture">
        <CameraCapture @captured="onCapture" />
      </section>

      <!-- Predicting -->
      <div v-if="isPredicting" class="status-card gradient-card" aria-live="polite">
        <p class="status-text">Classifying…</p>
      </div>

      <!-- Classifier error -->
      <div v-else-if="classifierStore.error" class="error-card" role="alert">
        <p>{{ classifierStore.error }}</p>
        <button class="btn-secondary neon-hover" @click="reset" aria-label="Try again">
          Try again
        </button>
      </div>

      <!-- Prediction result (non-low-confidence) -->
      <section
        v-else-if="classifierStore.lastPrediction && !classifierStore.lastPrediction.isLowConfidence"
        class="result-section"
        aria-label="Prediction result"
      >
        <PredictionResult :prediction="classifierStore.lastPrediction" />
        <div class="result-actions">
          <button class="btn-confirm neon-hover" @click="onConfirm" aria-label="Confirm prediction">
            ✓ Confirm
          </button>
          <button class="btn-correct neon-hover" @click="onCorrect" aria-label="Correct prediction">
            ✎ Correct
          </button>
        </div>
      </section>

      <!-- Correction color picker -->
      <section
        v-else-if="showCorrection"
        class="correction-section gradient-card"
        aria-label="Select correct color"
      >
        <h2 class="section-title neon-text-magenta">What color is it?</h2>
        <ColorPicker @selected="onColorSelected" />
        <button class="btn-secondary neon-hover" @click="reset" aria-label="Cancel correction">
          Cancel
        </button>
      </section>

      <!-- Confirmation feedback -->
      <div
        v-if="confirmationMessage"
        class="confirmation-card gradient-card"
        role="status"
        aria-live="polite"
      >
        <p class="confirmation-text neon-text-lime">{{ confirmationMessage }}</p>
        <button class="btn-secondary neon-hover" @click="reset" aria-label="Classify another">
          Classify another
        </button>
      </div>
    </template>

    <!-- Low-confidence prompt (overlay) -->
    <LowConfidencePrompt
      v-if="classifierStore.lastPrediction?.isLowConfidence && !showCorrection"
      :prediction="classifierStore.lastPrediction"
      @confirm="onConfirm"
      @correct="onCorrect"
    />
  </main>
</template>

<style scoped>
.classify-view {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1.5rem 1rem;
  gap: 1.5rem;
  background: var(--bg-primary);
  font-family: var(--font-family);
}

.classify-header {
  text-align: center;
  max-width: 400px;
}

.title {
  font-size: 1.75rem;
  font-weight: 800;
  color: var(--neon-cyan);
  margin: 0 0 0.375rem;
  text-shadow: 0 0 10px var(--neon-cyan), 0 0 20px var(--neon-cyan);
}

.subtitle {
  font-size: 0.9rem;
  color: var(--text-secondary);
  margin: 0;
  line-height: 1.5;
}

.camera-section,
.result-section,
.correction-section {
  width: 100%;
  max-width: 400px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.correction-section {
  padding: 1.5rem;
  gap: 1.25rem;
}

.section-title {
  font-size: 1.1rem;
  font-weight: 700;
  margin: 0;
  color: var(--neon-magenta);
}

.status-card {
  width: 100%;
  max-width: 400px;
  padding: 1.25rem;
  text-align: center;
}

.status-text {
  color: var(--text-secondary);
  font-size: 0.95rem;
  margin: 0;
}

.error-card {
  width: 100%;
  max-width: 400px;
  padding: 1rem;
  border: 1px solid var(--error-color);
  border-radius: var(--border-radius);
  background: rgba(255, 68, 68, 0.08);
  color: var(--error-color);
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  font-size: 0.9rem;
}

.confirmation-card {
  width: 100%;
  max-width: 400px;
  padding: 1.25rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  border-color: var(--success-color);
}

.confirmation-text {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}

.result-actions {
  display: flex;
  gap: 0.75rem;
  width: 100%;
}

.btn-confirm {
  flex: 1;
  padding: 0.75rem 1rem;
  background: var(--gradient-button-secondary);
  color: var(--bg-primary);
  border: none;
  border-radius: var(--border-radius-sm);
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-correct,
.btn-secondary {
  flex: 1;
  padding: 0.75rem 1rem;
  background: transparent;
  border: 2px solid var(--neon-magenta);
  color: var(--neon-magenta);
  border-radius: var(--border-radius-sm);
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-secondary {
  border-color: var(--text-muted);
  color: var(--text-secondary);
  flex: 0 0 auto;
}
</style>
