<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { CameraService } from '../../services/camera.service';
import { CameraPermissionDeniedError } from '../../types';

const emit = defineEmits<{ captured: [blob: Blob] }>();

const videoRef = ref<HTMLVideoElement | null>(null);
const isStreaming = ref(false);
const error = ref<string | null>(null);
const isCapturing = ref(false);

const cameraService = new CameraService();

async function startCamera(): Promise<void> {
  error.value = null;
  try {
    if (!videoRef.value) return;
    await cameraService.startStream(videoRef.value, 'environment');
    isStreaming.value = true;
  } catch (err) {
    if (err instanceof CameraPermissionDeniedError) {
      error.value = 'Camera access denied. Enable camera permission in browser settings and reload.';
    } else {
      error.value = (err as Error).message ?? 'Camera unavailable. Please check your device settings.';
    }
    isStreaming.value = false;
  }
}

async function capture(): Promise<void> {
  if (!videoRef.value || !isStreaming.value || isCapturing.value) return;
  isCapturing.value = true;
  try {
    const blob = await cameraService.captureFrame(videoRef.value);
    emit('captured', blob);
  } catch (err) {
    error.value = (err as Error).message ?? 'Failed to capture photo. Please try again.';
  } finally {
    isCapturing.value = false;
  }
}

onMounted((): void => {
  startCamera();
});

onUnmounted((): void => {
  cameraService.stopStream();
  isStreaming.value = false;
});
</script>

<template>
  <div class="camera-capture">
    <div class="camera-preview-wrapper">
      <video
        ref="videoRef"
        autoplay
        playsinline
        muted
        aria-label="Camera preview"
        class="camera-preview"
      ></video>
      <div v-if="!isStreaming && !error" class="camera-loading" aria-live="polite">
        ⏳ Starting camera...
      </div>
    </div>

    <button
      @click="capture"
      :disabled="!isStreaming || isCapturing"
      aria-label="Capture photo"
      class="capture-button neon-hover"
    >
      📷 {{ isCapturing ? 'Capturing...' : 'Capture' }}
    </button>

    <p v-if="error" role="alert" class="error-message">
      {{ error }}
    </p>
  </div>
</template>

<style scoped>
.camera-capture {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.camera-preview-wrapper {
  position: relative;
  width: 100%;
  max-width: 400px;
  aspect-ratio: 4/3;
  background: var(--bg-secondary);
  border-radius: var(--border-radius);
  overflow: hidden;
  border: 1px solid var(--border-color);
  box-shadow: var(--shadow-card);
}

.camera-preview {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.camera-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-primary);
  font-size: 0.875rem;
  text-shadow: 0 0 10px var(--neon-cyan);
}

.capture-button {
  padding: 0.75rem 2rem;
  background: var(--gradient-button);
  color: var(--bg-primary);
  border: none;
  border-radius: 9999px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: var(--shadow-button);
}

.capture-button:disabled {
  background: var(--text-muted);
  color: var(--text-secondary);
  cursor: not-allowed;
  box-shadow: none;
}

.capture-button:not(:disabled):hover {
  box-shadow: var(--neon-glow-cyan);
  transform: translateY(-2px);
}

.capture-button:focus {
  outline: none;
  box-shadow: var(--neon-glow-cyan);
}

.error-message {
  color: var(--error-color);
  font-size: 0.875rem;
  text-align: center;
  max-width: 320px;
  text-shadow: 0 0 5px var(--error-color);
}
</style>
