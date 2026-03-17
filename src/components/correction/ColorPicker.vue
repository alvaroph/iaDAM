<script setup lang="ts">
import { ref } from 'vue';
import { CONFIG } from '../../config';

const emit = defineEmits<{ selected: [color: string] }>();

const focusedIndex = ref(0);

// Map each color name to a CSS color for the swatch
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

const colors = CONFIG.COLOR_VOCABULARY as unknown as string[];

function selectColor(color: string): void {
  emit('selected', color);
}

function onKeyDown(event: KeyboardEvent, index: number): void {
  let next = index;

  if (event.key === 'ArrowRight') {
    next = (index + 1) % colors.length;
  } else if (event.key === 'ArrowLeft') {
    next = (index - 1 + colors.length) % colors.length;
  } else if (event.key === 'ArrowDown') {
    next = Math.min(index + 3, colors.length - 1);
  } else if (event.key === 'ArrowUp') {
    next = Math.max(index - 3, 0);
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    selectColor(colors[index]);
    return;
  } else {
    return;
  }

  event.preventDefault();
  focusedIndex.value = next;
  const buttons = document.querySelectorAll('.color-option');
  const target = buttons[next] as HTMLElement | undefined;
  if (target) target.focus();
}
</script>

<template>
  <div
    class="color-picker"
    role="radiogroup"
    aria-label="Select marker color"
  >
    <p class="picker-label">🎨 Select a color:</p>
    <div class="color-grid">
      <button
        v-for="(color, index) in colors"
        :key="color"
        class="color-option neon-hover"
        role="radio"
        :aria-checked="false"
        :aria-label="color"
        :tabindex="index === focusedIndex ? 0 : -1"
        @click="selectColor(color)"
        @keydown="onKeyDown($event, index)"
      >
        <span
          class="color-swatch"
          :style="{
            backgroundColor: colorSwatches[color],
            border: color === 'white' ? '1px solid var(--neon-cyan)' : 'none',
            boxShadow: `0 0 8px ${colorSwatches[color]}`,
          }"
          aria-hidden="true"
        ></span>
        <span class="color-name">{{ color }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.color-picker {
  width: 100%;
  max-width: 360px;
}

.picker-label {
  color: var(--text-primary);
  font-size: 1rem;
  margin: 0 0 1rem 0;
  text-shadow: 0 0 5px var(--neon-cyan);
}

.color-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.75rem;
}

.color-option {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0.75rem;
  background: var(--bg-secondary);
  border: 2px solid var(--border-color);
  border-radius: var(--border-radius-sm);
  cursor: pointer;
  transition: all 0.2s ease;
  font-size: 0.8rem;
}

.color-option:hover {
  background: var(--bg-tertiary);
  border-color: var(--neon-cyan);
  box-shadow: var(--neon-glow-cyan);
}

.color-option:focus {
  outline: none;
  border-color: var(--neon-cyan);
  box-shadow: var(--neon-glow-cyan);
}

.color-swatch {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: block;
  transition: box-shadow 0.2s ease;
}

.color-name {
  color: var(--text-primary);
  font-weight: 500;
  text-transform: capitalize;
}
</style>
