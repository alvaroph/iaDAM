<script setup lang="ts">
import type { ColorPrediction } from '../../types';

defineProps<{ prediction: ColorPrediction }>();

const colorSwatches: Record<string, string> = {
  red: '#ef4444',
  orange: '#f97316',
  yellow: '#eab308',
  green: '#22c55e',
  blue: '#3b82f6',
  purple: '#a855f7',
  pink: '#ec4899',
  brown: '#92400e',
  black: '#111827',
  white: '#f9fafb',
  grey: '#9ca3af',
};

function confidencePct(confidence: number): string {
  return `${Math.round(confidence * 100)}%`;
}
</script>

<template>
  <div class="prediction-result gradient-card" role="region" aria-label="Classification result">
    <div class="color-display">
      <span
        class="color-swatch-large"
        :style="{
          backgroundColor: colorSwatches[prediction.predictedLabel] ?? '#888',
          border: prediction.predictedLabel === 'white' ? '2px solid var(--neon-cyan)' : 'none',
          boxShadow: `0 0 16px ${colorSwatches[prediction.predictedLabel] ?? '#888'}`,
        }"
        aria-hidden="true"
      ></span>
      <h2 class="color-label neon-text">{{ prediction.predictedLabel }}</h2>
    </div>

    <div class="confidence-section">
      <p class="confidence-text">
        Confidence:
        <strong>{{ confidencePct(prediction.confidence) }}</strong>
      </p>
      <div
        class="confidence-bar-track"
        role="progressbar"
        :aria-valuenow="Math.round(prediction.confidence * 100)"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="`Confidence: ${confidencePct(prediction.confidence)}`"
      >
        <div
          class="confidence-bar-fill"
          :class="{ 'low-confidence': prediction.isLowConfidence }"
          :style="{ width: confidencePct(prediction.confidence) }"
        ></div>
      </div>
    </div>

    <p v-if="prediction.isLowConfidence" class="low-confidence-hint" role="alert">
      Low confidence — please verify or correct.
    </p>

    <p class="classifier-type">
      via {{ prediction.classifierType === 'mobilenet' ? 'MobileNet model' : 'histogram' }}
      <span class="model-version">({{ prediction.modelVersion }})</span>
    </p>
  </div>
</template>

<style scoped>
.prediction-result {
  width: 100%;
  max-width: 400px;
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.color-display {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.color-swatch-large {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  display: block;
  flex-shrink: 0;
  transition: box-shadow 0.3s ease;
}

.color-label {
  font-size: 2rem;
  font-weight: 800;
  margin: 0;
  text-transform: capitalize;
}

.confidence-section {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.confidence-text {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.confidence-text strong {
  color: var(--text-primary);
  font-weight: 700;
}

.confidence-bar-track {
  width: 100%;
  height: 10px;
  background: var(--bg-tertiary);
  border-radius: 9999px;
  overflow: hidden;
  border: 1px solid var(--border-color);
}

.confidence-bar-fill {
  height: 100%;
  background: var(--gradient-button-secondary);
  border-radius: 9999px;
  transition: width 0.4s ease;
}

.confidence-bar-fill.low-confidence {
  background: linear-gradient(135deg, var(--warning-color) 0%, var(--error-color) 100%);
}

.low-confidence-hint {
  margin: 0;
  font-size: 0.85rem;
  color: var(--warning-color);
  text-shadow: 0 0 5px var(--warning-color);
}

.classifier-type {
  margin: 0;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.model-version {
  font-style: italic;
}
</style>
