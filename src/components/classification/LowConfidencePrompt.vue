<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import type { ColorPrediction } from '../../types';

defineProps<{ prediction: ColorPrediction }>();
const emit = defineEmits<{ confirm: []; correct: [] }>();

const dialogRef = ref<HTMLElement | null>(null);
const previousFocus = ref<HTMLElement | null>(null);

onMounted(() => {
  previousFocus.value = document.activeElement as HTMLElement;
  // Focus first focusable element in dialog
  const first = dialogRef.value?.querySelector<HTMLElement>('button, [tabindex]');
  first?.focus();
});

onUnmounted(() => {
  previousFocus.value?.focus();
});

function trapFocus(event: KeyboardEvent): void {
  if (event.key !== 'Tab' || !dialogRef.value) return;
  const focusable = Array.from(
    dialogRef.value.querySelectorAll<HTMLElement>('button, [tabindex="0"]'),
  ).filter((el) => !el.hasAttribute('disabled'));
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey) {
    if (document.activeElement === first) {
      event.preventDefault();
      last.focus();
    }
  } else {
    if (document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
}

function onKeyDown(event: KeyboardEvent): void {
  trapFocus(event);
  if (event.key === 'Escape') {
    emit('confirm');
  }
}
</script>

<template>
  <div class="overlay" role="presentation" aria-hidden="true" @click.self="emit('confirm')">
    <div
      ref="dialogRef"
      role="dialog"
      aria-modal="true"
      aria-labelledby="low-confidence-title"
      aria-describedby="low-confidence-desc"
      class="dialog gradient-card"
      @keydown="onKeyDown"
    >
      <h2 id="low-confidence-title" class="dialog-title">
        ⚠️ Low Confidence
      </h2>
      <p id="low-confidence-desc" class="dialog-desc">
        The model predicted
        <strong class="predicted-label">{{ prediction.predictedLabel }}</strong>
        with only
        <strong>{{ Math.round(prediction.confidence * 100) }}%</strong> confidence.
      </p>
      <p class="dialog-question">Is this correct?</p>
      <div class="dialog-actions">
        <button
          class="btn-confirm neon-hover"
          aria-label="`Confirm prediction as ${prediction.predictedLabel}`"
          @click="emit('confirm')"
        >
          ✓ Yes, confirm
        </button>
        <button
          class="btn-correct neon-hover"
          aria-label="Correct the prediction"
          @click="emit('correct')"
        >
          ✎ No, correct it
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  padding: 1rem;
  backdrop-filter: blur(4px);
}

.dialog {
  width: 100%;
  max-width: 360px;
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  border: 1px solid var(--neon-orange);
  box-shadow: 0 0 20px rgba(255, 140, 0, 0.3);
  border-radius: var(--border-radius-lg);
}

.dialog-title {
  font-size: 1.25rem;
  font-weight: 800;
  margin: 0;
  color: var(--warning-color);
  text-shadow: 0 0 10px var(--warning-color);
}

.dialog-desc {
  margin: 0;
  font-size: 0.95rem;
  color: var(--text-primary);
  line-height: 1.5;
}

.predicted-label {
  color: var(--neon-cyan);
  text-transform: capitalize;
}

.dialog-question {
  margin: 0;
  font-size: 0.95rem;
  color: var(--text-secondary);
}

.dialog-actions {
  display: flex;
  gap: 0.75rem;
}

.btn-confirm,
.btn-correct {
  flex: 1;
  padding: 0.75rem 1rem;
  border-radius: var(--border-radius-sm);
  font-size: 0.9rem;
  font-weight: 600;
  border: 2px solid transparent;
  cursor: pointer;
}

.btn-confirm {
  background: var(--gradient-button-secondary);
  color: var(--bg-primary);
}

.btn-correct {
  background: transparent;
  border-color: var(--neon-magenta);
  color: var(--neon-magenta);
}

.btn-correct:hover {
  background: rgba(255, 0, 255, 0.1);
  box-shadow: 0 0 10px var(--neon-magenta);
}

@media (max-width: 360px) {
  .dialog-actions {
    flex-direction: column;
  }
}
</style>
