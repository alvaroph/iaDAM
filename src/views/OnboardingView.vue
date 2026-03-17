<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import CameraCapture from '../components/camera/CameraCapture.vue';
import SampleCounter from '../components/training/SampleCounter.vue';
import TrainingProgress from '../components/training/TrainingProgress.vue';
import ColorPicker from '../components/correction/ColorPicker.vue';
import { useSamplesStore } from '../stores/samples';
import { useTrainerStore } from '../stores/trainer';
import { InsufficientSamplesError } from '../types';

type Step = 'capture' | 'label' | 'training' | 'done';

const router = useRouter();
const samplesStore = useSamplesStore();
const trainerStore = useTrainerStore();

const currentStep = ref<Step>('capture');
const pendingBlob = ref<Blob | null>(null);
const previewUrl = ref<string | null>(null);
const trainingError = ref<string | null>(null);

const minimumRequired = trainerStore.getMinimumRequired();
const isDev = import.meta.env.DEV;

async function devSkipToClassify(): Promise<void> {
  await samplesStore.markBootstrapComplete();
  await router.push('/classify');
}

const canStartTraining = computed((): boolean =>
  samplesStore.totalSamples >= minimumRequired
);

const isTraining = computed((): boolean => trainerStore.isTraining);
const trainingProgress = computed((): number => trainerStore.progress);

function onFrameCaptured(blob: Blob): void {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
  pendingBlob.value = blob;
  previewUrl.value = URL.createObjectURL(blob);
  currentStep.value = 'label';
}

async function onColorSelected(color: string): Promise<void> {
  if (!pendingBlob.value) return;
  try {
    await samplesStore.addSample(pendingBlob.value, color, 'bootstrap');
  } catch (err) {
    // Non-fatal: log and continue; user can retry
    console.warn('Failed to save sample:', err);
  }
  pendingBlob.value = null;
  currentStep.value = 'capture';
}

function cancelLabel(): void {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
  pendingBlob.value = null;
  previewUrl.value = null;
  currentStep.value = 'capture';
}

async function startTraining(): Promise<void> {
  currentStep.value = 'training';
  trainingError.value = null;
  try {
    await trainerStore.trainBootstrap();
    currentStep.value = 'done';
    await samplesStore.markBootstrapComplete();
    await router.push('/classify');
  } catch (err) {
    if (err instanceof InsufficientSamplesError) {
      trainingError.value = `Not enough samples: need ${err.required}, have ${err.current}. Keep collecting.`;
    } else {
      trainingError.value = 'Training failed. Your samples are safe — tap Retry to try again.';
    }
    currentStep.value = 'capture';
  }
}

onMounted(async (): Promise<void> => {
  await samplesStore.loadBootstrapSession();
});
</script>

<template>
  <main class="onboarding-view animated-gradient" aria-label="Onboarding: collect training samples">
    <header class="onboarding-header">
      <h1 class="title neon-text">🎯 Marker Color Classifier</h1>
      <p class="subtitle">
        Teach the AI to recognize your markers. ✨
        Capture a photo of each marker and select its color. 📸
      </p>
    </header>

    <!-- Progress counter — always visible -->
    <section class="counter-section" aria-label="Collection progress">
      <SampleCounter
        :current="samplesStore.totalSamples"
        :required="minimumRequired"
      />
    </section>

    <!-- Step: Capture photo -->
    <section
      v-if="currentStep === 'capture'"
      class="step-section"
      aria-label="Step 1: Capture a photo of your marker"
    >
      <p
        class="step-hint"
        role="status"
        aria-live="polite"
      >
        📷 Point the camera at a marker and tap Capture.
      </p>

      <CameraCapture @captured="onFrameCaptured" />

      <div
        v-if="trainingError"
        role="alert"
        class="error-banner"
      >
        ⚠️ {{ trainingError }}
      </div>

      <button
        v-if="canStartTraining"
        class="primary-button start-training-button neon-hover"
        @click="startTraining"
        aria-label="Start training the AI model with collected samples"
      >
        🚀 Start Training ({{ samplesStore.totalSamples }} samples)
      </button>

      <!-- DEV ONLY: skip training gate for quick testing -->
      <button
        v-if="isDev"
        class="dev-skip-button"
        @click="devSkipToClassify"
        aria-label="Dev: skip onboarding and go to classify"
      >
        ⚡ Dev: Skip to Classify
      </button>
    </section>

    <!-- Step: Select color label -->
    <section
      v-else-if="currentStep === 'label'"
      class="step-section"
      aria-label="Step 2: Select the color of this marker"
      aria-live="assertive"
    >
      <p class="step-hint">🎨 What color is this marker?</p>

      <div v-if="previewUrl" class="preview-wrapper">
        <img
          :src="previewUrl"
          alt="Captured marker photo"
          class="captured-preview"
        />
      </div>

      <ColorPicker @selected="onColorSelected" />

      <button
        class="secondary-button"
        @click="cancelLabel"
        aria-label="Discard this photo and take a new one"
      >
        🔄 Retake photo
      </button>
    </section>

    <!-- Step: Training in progress -->
    <section
      v-else-if="currentStep === 'training'"
      class="step-section"
      aria-label="Training the AI model"
    >
      <p class="step-hint">🧠 Training your personal model. This may take a minute.</p>

      <TrainingProgress
        :progress="trainingProgress"
        :is-training="isTraining"
      />
    </section>
  </main>
</template>

<style scoped>
.onboarding-view {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1.5rem 1rem 3rem;
  gap: 1.5rem;
  background: var(--bg-primary);
  font-family: var(--font-family);
}

.onboarding-header {
  text-align: center;
  max-width: 400px;
}

.title {
  font-size: 1.75rem;
  font-weight: 800;
  color: var(--neon-cyan);
  margin: 0 0 0.375rem;
  text-shadow: 0 0 10px var(--neon-cyan), 0 0 20px var(--neon-cyan), 0 0 40px var(--neon-cyan);
}

.subtitle {
  font-size: 0.9rem;
  color: var(--text-secondary);
  margin: 0;
  line-height: 1.5;
}

.counter-section {
  width: 100%;
  max-width: 400px;
}

.step-section {
  width: 100%;
  max-width: 400px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.step-hint {
  font-size: 0.95rem;
  color: var(--text-primary);
  text-align: center;
  margin: 0;
}

.preview-wrapper {
  width: 180px;
  height: 180px;
  border-radius: var(--border-radius);
  overflow: hidden;
  border: 2px solid var(--neon-cyan);
  box-shadow: var(--neon-glow-cyan);
}

.captured-preview {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.error-banner {
  width: 100%;
  background: rgba(255, 68, 68, 0.1);
  border: 1px solid var(--error-color);
  border-radius: var(--border-radius-sm);
  padding: 0.75rem 1rem;
  color: var(--error-color);
  font-size: 0.875rem;
  text-align: center;
  text-shadow: 0 0 5px var(--error-color);
}

.primary-button {
  padding: 0.75rem 2rem;
  background: var(--gradient-button);
  color: var(--bg-primary);
  border: none;
  border-radius: 9999px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  width: 100%;
  max-width: 320px;
  box-shadow: var(--shadow-button);
}

.primary-button:hover {
  box-shadow: var(--neon-glow-cyan);
  transform: translateY(-2px);
}

.primary-button:focus {
  outline: none;
  box-shadow: var(--neon-glow-cyan);
}

.secondary-button {
  padding: 0.5rem 1.5rem;
  background: transparent;
  color: var(--neon-magenta);
  border: 1.5px solid var(--neon-magenta);
  border-radius: 9999px;
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.secondary-button:hover {
  border-color: var(--neon-cyan);
  color: var(--neon-cyan);
  box-shadow: var(--neon-glow-magenta);
}

.start-training-button {
  margin-top: 0.5rem;
}

.dev-skip-button {
  margin-top: 0.25rem;
  padding: 0.4rem 1rem;
  background: transparent;
  color: var(--text-muted);
  border: 1px dashed var(--text-muted);
  border-radius: var(--border-radius-sm);
  font-size: 0.75rem;
  cursor: pointer;
  opacity: 0.6;
}

.dev-skip-button:hover {
  opacity: 1;
  color: var(--neon-orange);
  border-color: var(--neon-orange);
}
</style>
