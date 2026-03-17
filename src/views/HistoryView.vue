<script setup lang="ts">
// HistoryView — US3 stub (Phase 5)
</script>

<template>
  <main class="history-view animated-gradient">
    <header class="history-header">
      <h1 class="title neon-text-lime">📜 History</h1>
      <p class="subtitle">View past classifications and training history. 🗂️</p>
    </header>
    
    <div class="content">
      <p class="coming-soon">🚀 Coming soon...</p>
    </div>
  </main>
</template>

<style scoped>
.history-view {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1.5rem 1rem;
  gap: 1.5rem;
  background: var(--bg-primary);
  font-family: var(--font-family);
}

.history-header {
  text-align: center;
  max-width: 400px;
}

.title {
  font-size: 1.75rem;
  font-weight: 800;
  color: var(--neon-lime);
  margin: 0 0 0.375rem;
  text-shadow: 0 0 10px var(--neon-lime), 0 0 20px var(--neon-lime);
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
  color: var(--neon-purple);
  text-shadow: 0 0 10px var(--neon-purple);
}
</style>
