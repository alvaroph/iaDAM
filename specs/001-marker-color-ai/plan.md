# Implementation Plan: Local AI Marker Color Classifier

**Branch**: `001-marker-color-ai` | **Date**: 2026-03-12 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/001-marker-color-ai/spec.md`

---

## Summary

Build a Progressive Web App (PWA) that classifies marker colors from camera photos using
on-device AI. The app requires no backend and runs entirely in the browser. On first launch,
users complete a guided labeling session to bootstrap a local model (MobileNet v2 transfer
learning via TensorFlow.js). During normal use the app classifies photos, saves user
corrections, and allows manual model retraining — all stored in IndexedDB with no network
dependency after first load.

---

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode)
**Primary Dependencies**: Vue 3.x (Composition API + `<script setup>`), TensorFlow.js 4.x,
`@tensorflow-models/mobilenet` 2.1.x, Dexie.js 4.x, Pinia 2.x, Vue Router 4.x,
Vite 5.x, `vite-plugin-pwa` 0.x, Workbox 7.x, Vitest 1.x, Vue Test Utils 2.x
**Storage**: IndexedDB — Dexie.js 4.x for training samples and session metadata;
TF.js built-in `indexeddb://` handler for classifier head model weights
**Testing**: Vitest 1.x + Vue Test Utils 2.x + `fake-indexeddb` (for IndexedDB mocking)
**Target Platform**: Progressive Web App; Chrome 90+, Firefox 90+, Safari 15+; desktop and
mobile; offline-capable after first load
**Project Type**: PWA (single-page application, no backend, no server-side code)
**Performance Goals**: Initial page load ≤ 2s (TF.js lazy-loaded); classification result
≤ 3s; retraining ≤ 5 min on mid-range device with ≤ 500 samples
**Constraints**: No backend, no cloud, no data leaves the device; WCAG 2.1 AA; single-user;
offline-first; `shallowRef` required for TF.js objects in Vue reactive state
**Scale/Scope**: Single user per device; up to 500 training samples; 11 color classes;
no multi-device or multi-user scenarios

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

### I. Code Quality ✅

- ESLint + `@vue/eslint-config-typescript` configured from project start; zero warnings
  enforced in CI.
- All public service methods and Pinia store actions MUST have JSDoc comments.
- `shallowRef` usage for TF.js objects is a **non-optional architectural rule** (not a
  style preference); violating it causes silent tensor corruption.
- Functions exceeding 40 lines in service files MUST be refactored into helpers.

### II. Testing Standards ✅

- Target: ≥ 80% line coverage on all new code.
- Covered by:
  - Unit tests: `ClassifierService`, `TrainerService`, `HistogramService`, `StorageService`,
    `CameraService`, all Pinia stores.
  - Integration tests: Onboarding flow, Classification flow, Correction flow, Retraining flow.
- TF.js CPU backend used in all tests (WebGL unavailable in jsdom).
- `fake-indexeddb/auto` patches global IndexedDB for Dexie.js in tests.

### III. UX Consistency ✅

- Single shared design system (CSS variables + component library defined in Phase 1).
- Every low-confidence situation (confidence < threshold) MUST surface a visual prompt —
  no silent unreliable predictions (SC-008, FR-005).
- Every user-facing error (storage full, training failure, camera denied) MUST show an
  actionable message (not "An error occurred").
- WCAG 2.1 AA: camera button, color picker, history list, training trigger all require
  keyboard navigation and sufficient contrast ratios.

### IV. Performance Requirements — VIOLATIONS REQUIRING JUSTIFICATION ⚠️

The constitution requires API response times ≤ 200ms p95. Two operations in this project
intentionally exceed this threshold. Both are justified in the Complexity Tracking table below.

- **Classification response (≤ 3 s)**: ML inference — not a traditional API call.
- **Retraining (≤ 5 min)**: Batch ML operation — explicitly a background/long-running task.
- **Initial page load (≤ 2 s)** ✅: Met via TF.js dynamic import (deferred, not blocking render).
- **Main thread blocking**: Retraining MUST NOT block the UI. TF.js uses `tf.nextFrame()`
  between batches and yields to the browser event loop automatically.

---

## Project Structure

### Documentation (this feature)

```text
specs/001-marker-color-ai/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── services.md      # Phase 1 output — TypeScript service interfaces
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
src/
├── components/
│   ├── camera/
│   │   └── CameraCapture.vue       # Live camera preview + capture button
│   ├── classification/
│   │   ├── PredictionResult.vue    # Shows label + confidence bar
│   │   └── LowConfidencePrompt.vue # Overlay when confidence < threshold
│   ├── correction/
│   │   └── ColorPicker.vue         # Grid of all 11 color options
│   ├── training/
│   │   ├── TrainingProgress.vue    # Progress bar during training
│   │   └── SampleCounter.vue       # "N of M samples collected"
│   └── history/
│       ├── SampleList.vue          # Scrollable list of training samples
│       └── SampleItem.vue          # Single sample row with delete action
├── views/
│   ├── OnboardingView.vue          # US1: Bootstrap labeling flow
│   ├── ClassifyView.vue            # US2: Camera → predict → (correct)
│   ├── HistoryView.vue             # US2+US3: View and delete samples
│   └── TrainView.vue               # US4: Initiate retraining
├── stores/
│   ├── classifier.ts               # Pinia: model state + inference (shallowRef)
│   ├── trainer.ts                  # Pinia: training state + progress
│   └── samples.ts                  # Pinia: training sample CRUD + bootstrap state
├── services/
│   ├── classifier.service.ts       # TF.js MobileNet inference logic
│   ├── trainer.service.ts          # TF.js training + retraining logic
│   ├── histogram.service.ts        # HSV cold-start classifier
│   ├── storage.service.ts          # Dexie.js wrapper (implements StorageService)
│   └── camera.service.ts           # MediaDevices API wrapper
├── db/
│   └── index.ts                    # Dexie.js AppDB class + table definitions
├── config.ts                       # App-wide constants (thresholds, sizes)
├── types/
│   └── index.ts                    # Shared TypeScript interfaces
├── router/
│   └── index.ts                    # Vue Router: onboarding guard
├── App.vue
└── main.ts

public/
├── icons/                          # PWA icons (192×192, 512×512)
└── manifest.webmanifest

tests/
├── unit/
│   ├── services/
│   │   ├── classifier.service.spec.ts
│   │   ├── trainer.service.spec.ts
│   │   ├── histogram.service.spec.ts
│   │   └── storage.service.spec.ts
│   └── stores/
│       ├── classifier.store.spec.ts
│       ├── trainer.store.spec.ts
│       └── samples.store.spec.ts
└── integration/
    ├── onboarding.spec.ts          # US1: full bootstrap flow
    ├── classification.spec.ts      # US2: capture → predict → accept
    ├── correction.spec.ts          # US3: predict → correct → save
    └── retraining.spec.ts          # US4: trigger retrain → model update
```

**Structure Decision**: Single-project PWA (no backend, no separate API project). All
source under `src/`. Tests under `tests/` (unit + integration). The structure follows
Vue 3 best practices: components by domain, services for business logic, Pinia stores
for state management.

---

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|--------------------------------------|
| Classification response > 200ms (up to 3s) | MobileNet v2 WebGL inference takes 25–500ms on mobile; this is a fundamental ML operation, not an HTTP round-trip | Histogram-only (~50ms) achieves only 70–85% accuracy, failing SC-003 (85% after 20+ corrections/class) |
| Retraining operation up to 5 minutes | Training a neural network head over 500 images × 50 epochs in the browser requires real computation time; 5 min is the p95 upper bound on mid-range hardware | No alternative approach achieves the learning goal; reducing epochs/samples degrades accuracy below SC-007 target |
| `shallowRef` instead of `ref` for model objects | Vue's deep Proxy corrupts TF.js tensor internal references, causing silent prediction failures and memory leaks | Standard Vue `ref` is architecturally incompatible with TF.js objects; this is a framework constraint, not a preference |
