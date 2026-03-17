<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  current: number;
  required: number;
}>();

const percentage = computed((): number => {
  if (props.required === 0) return 100;
  return Math.min(100, Math.round((props.current / props.required) * 100));
});
</script>

<template>
  <div class="sample-counter">
    <p class="counter-label">
      📊 <span class="counter-current">{{ current }}</span>
      <span class="counter-separator"> of </span>
      <span class="counter-required">{{ required }}</span>
      <span> samples collected</span>
    </p>

    <div
      class="progress-bar-track"
      role="progressbar"
      :aria-valuenow="current"
      :aria-valuemin="0"
      :aria-valuemax="required"
      :aria-label="`${current} of ${required} samples collected`"
    >
      <div
        class="progress-bar-fill"
        :style="{ width: percentage + '%' }"
      ></div>
    </div>

    <p class="percentage-label">{{ percentage }}%</p>
  </div>
</template>

<style scoped>
.sample-counter {
  width: 100%;
  max-width: 400px;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.counter-label {
  font-size: 0.9rem;
  color: var(--text-secondary);
  margin: 0;
}

.counter-current {
  font-weight: 700;
  font-size: 1.1rem;
  color: var(--neon-cyan);
  text-shadow: 0 0 10px var(--neon-cyan);
}

.counter-required {
  font-weight: 600;
  color: var(--text-primary);
}

.progress-bar-track {
  width: 100%;
  height: 12px;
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
  transition: width 0.4s ease;
  box-shadow: 0 0 10px var(--neon-cyan);
}

.percentage-label {
  font-size: 0.75rem;
  color: var(--text-muted);
  margin: 0;
  text-align: right;
}
</style>
