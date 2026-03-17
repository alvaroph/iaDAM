# iaDAM Development Guidelines

Auto-generated from all feature plans. Last updated: 2026-03-12

## Active Technologies

- **Language**: TypeScript 5.x (strict mode)
- **Frontend**: Vue 3.x — Composition API + `<script setup>` ONLY (no Options API)
- **ML**: TensorFlow.js 4.x + `@tensorflow-models/mobilenet` 2.1.x
- **Storage**: Dexie.js 4.x (IndexedDB); TF.js built-in `indexeddb://` for model weights
- **State**: Pinia 2.x
- **Build/PWA**: Vite 5.x + vite-plugin-pwa + Workbox 7.x
- **Testing**: Vitest 1.x + Vue Test Utils 2.x + fake-indexeddb

## Critical Architectural Rules (DO NOT VIOLATE)

1. **NEVER use `ref()` for TF.js model objects** — use `shallowRef()`. Vue's deep Proxy
   wraps corrupt tensor references and causes silent prediction failures.
2. **NEVER store TF.js tensors in Vue reactive state** at all. Keep raw tensors in
   module-scope variables or `shallowRef` Pinia store fields.
3. **Always wrap TF.js inference and training in `tf.tidy()`** to prevent memory leaks.
4. **TF.js must be lazy-loaded** via dynamic `import('@tensorflow/tfjs')` — never
   imported at the top of `main.ts` (blocks initial render).
5. **All data stays on-device** — no network requests after first load. No backend.

## Project Structure

```text
src/
  components/    # Vue components (camera/, classification/, correction/, training/, history/)
  views/         # Route-level views (OnboardingView, ClassifyView, HistoryView, TrainView)
  stores/        # Pinia stores (classifier.ts, trainer.ts, samples.ts)
  services/      # Business logic (classifier, trainer, histogram, storage, camera)
  db/            # Dexie.js database definition
  config.ts      # App constants (confidence threshold, min samples, etc.)
  types/         # Shared TypeScript interfaces
tests/
  unit/          # Service + store unit tests (TF.js CPU backend + fake-indexeddb)
  integration/   # Full flow tests (onboarding, classification, correction, retraining)
```

## Commands

```bash
npm run dev        # Start Vite dev server
npm run build      # Production PWA build
npm run test       # All tests
npm run test:coverage  # Coverage (must be ≥80% to pass)
npm run lint       # ESLint (zero warnings required)
```

## Code Style

- TypeScript strict mode; no `any`; explicit return types on all service methods
- `<script setup lang="ts">` in all Vue SFCs
- JSDoc on all public service methods and Pinia store actions

## Recent Changes

- 2026-03-12 (001-marker-color-ai): Initial project setup — Vue 3 PWA + TF.js local classifier

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->
