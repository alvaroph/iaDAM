import { createRouter, createWebHistory } from 'vue-router';
import OnboardingView from '../views/OnboardingView.vue';
import { useSamplesStore } from '../stores/samples';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: '/classify',
    },
    {
      path: '/onboarding',
      name: 'onboarding',
      component: OnboardingView,
    },
    {
      path: '/classify',
      name: 'classify',
      component: () => import('../views/ClassifyView.vue'),
    },
    {
      path: '/history',
      name: 'history',
      component: () => import('../views/HistoryView.vue'),
    },
    {
      path: '/train',
      name: 'train',
      component: () => import('../views/TrainView.vue'),
    },
  ],
});

router.beforeEach(async (to) => {
  // Only guard non-onboarding routes
  if (to.name === 'onboarding') {
    return true;
  }

  const samplesStore = useSamplesStore();

  // Ensure bootstrap session is loaded
  if (samplesStore.bootstrapSession === null) {
    await samplesStore.loadBootstrapSession();
  }

  if (!samplesStore.isBootstrapComplete) {
    return { name: 'onboarding' };
  }

  return true;
});

export default router;
