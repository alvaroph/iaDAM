import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import './assets/theme.css';

// Request persistent storage early so data survives browser eviction
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {
    // Non-critical — app works without persistent storage grant
  });
}

const app = createApp(App);
app.use(createPinia());
app.use(router);
app.mount('#app');
