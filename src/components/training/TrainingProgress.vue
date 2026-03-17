<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  progress: number;
  isTraining: boolean;
}>();

const percentage = computed((): number => Math.round(props.progress * 100));
const isComplete = computed((): boolean => !props.isTraining && props.progress >= 1);

const statusMessage = computed((): string => {
  if (isComplete.value) return '✅ Training complete!';
  if (props.isTraining) return `🧠 Training model… ${percentage.value}%`;
  return '✨ Ready to train';
});
</script>

<template>
  <div class="training-progress" role="status" :aria-live="isTraining ? 'polite' : 'off'">
    <p class="status-message" :class="{ complete: isComplete }">
      {{ statusMessage }}
    </p>

    <div
      class="progress-bar-track"
      role="progressbar"
      :aria-valuenow="percentage"
      :aria-valuemin="0"
      :aria-valuemax="100"
      :aria-label="statusMessage"
    >
      <div
        class="progress-bar-fill"
        :class="{ animated: isTraining, complete: isComplete }"
        :style="{ width: percentage + '%' }"
      ></div>
    </div>

    <p class="percentage-label">{{ percentage }}%</p>
  </div>
</template>

<style scoped>
.training-progress {
  width: 100%;
  max-width: 400px;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.status-message {
  font-size: 0.95rem;
  color: var(--text-primary);
  font-weight: 500;
  margin: 0;
  text-shadow: 0 0 5px var(--neon-cyan);
}

.status-message.complete {
  color: var(--neon-lime);
  font-weight: 700;
  text-shadow: 0 0 10px var(--neon-lime), 0 0 20px var(--neon-lime);
}

.progress-bar-track {
  width: 100%;
  height: 14px;
  background: var(--bg-secondary);
  border-radius: 9999px;
  overflow: hidden;
  border: 1px solid var(--border-color);
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.3);
}

.progress-bar-fill {
  height: 100%;
  background: var(--gradient-button);
  border-radius: 9999px;
  transition: width 0.3s ease;
}

.progress-bar-fill.complete {
  background: var(--neon-lime);
  box-shadow: var(--neon-glow-lime);
}

.progress-bar-fill.animated {
  background: linear-gradient(90deg, var(--neon-cyan) 0%, var(--neon-magenta) 50%, var(--neon-cyan) 100%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.percentage-label {
  font-size: 0.75rem;
  color: var(--text-secondary);
  margin: 0;
  text-align: right;
}

@media (prefers-reduced-motion: reduce) {
  .progress-bar-fill.animated {
    animation: none;
  }
}
</style>
