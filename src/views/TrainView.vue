<script setup lang="ts">
// TrainView — US4 stub (Phase 6)
</script>

<template>
  <main class="train-view animated-gradient">
    <header class="train-header">
      <h1 class="title neon-text-magenta">🧠 Train Model</h1>
      <p class="subtitle">Retrain or improve your marker classifier. 📊</p>
    </header>
    
    <div class="content">
      <p class="coming-soon">🚀 Coming soon...</p>
    </div>
  </main>
</template>

<style scoped>
.train-view {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1.5rem 1rem;
  gap: 1.5rem;
  background: var(--bg-primary);
  font-family: var(--font-family);
}

.train-header {
  text-align: center;
  max-width: 400px;
}

.title {
  font-size: 1.75rem;
  font-weight: 800;
  color: var(--neon-magenta);
  margin: 0 0 0.375rem;
  text-shadow: 0 0 10px var(--neon-magenta), 0 0 20px var(--neon-magenta);
}

.subtitle {
  font-size: 0.9rem;
  color: var(--text-secondary);
  margin: 0;
  line-height: 1.5;
}

.content {
  width: 100%;
  max-width: 400px;
  text-align: center;
}

.coming-soon {
  font-size: 1.2rem;
  color: var(--neon-cyan);
  text-shadow: 0 0 10px var(--neon-cyan);
}
</style>
