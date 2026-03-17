<script setup lang="ts">
import { onMounted } from 'vue';
import { RouterView } from 'vue-router';
import { useSamplesStore } from './stores/samples';

const samplesStore = useSamplesStore();

onMounted(async (): Promise<void> => {
  await samplesStore.loadBootstrapSession();
});
</script>

<template>
  <RouterView />
</template>
