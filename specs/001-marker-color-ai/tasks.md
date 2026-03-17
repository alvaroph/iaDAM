---

description: "Task list for Local AI Marker Color Classifier PWA"
---

# Tasks: Local AI Marker Color Classifier

**Input**: Design documents from `/specs/001-marker-color-ai/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/services.md ✅

**Tests**: Included — the project constitution mandates ≥80% coverage with Test-Driven or
Test-Alongside discipline for all business logic.

**Organization**: Tasks grouped by user story for independent implementation and testing.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US4)
- Exact file paths included in all task descriptions

## Path Conventions

Single-project PWA at repository root:
- Source: `src/` (components, views, stores, services, db, types, router)
- Tests: `tests/unit/` and `tests/integration/`
- Public: `public/` (manifest, icons)

---

## Phase 1: Setup (Project Initialization)

**Purpose**: Initialize the Vite + Vue 3 PWA project and establish the shared foundation.

- [x] T001 Initialize Vite project with Vue 3 + TypeScript template: `npm create vite@latest . -- --template vue-ts`
- [x] T002 [P] Install all dependencies: `@tensorflow/tfjs`, `@tensorflow-models/mobilenet`, `dexie`, `pinia`, `vue-router`, `vite-plugin-pwa` — update `package.json`
- [x] T003 [P] Configure ESLint with `@vue/eslint-config-typescript` (strict, zero-warning policy) in `eslint.config.ts`
- [x] T004 [P] Configure Vitest with jsdom environment and `fake-indexeddb` global setup in `vitest.config.ts`
- [x] T005 [P] Create full directory structure per plan.md: `src/components/{camera,classification,correction,training,history}`, `src/{views,stores,services,db,types,router}`, `tests/{unit/{services,stores},integration}`, `public/icons`
- [x] T006 [P] Create `src/config.ts` with all app constants: `CONFIDENCE_THRESHOLD=0.70`, `BOOTSTRAP_MIN_SAMPLES_PER_CLASS=15`, `MODEL_ID_PREFIX='marker-head'`, `MAX_MODEL_VERSIONS=2`, `IMAGE_JPEG_QUALITY=0.85`, `IMAGE_SIZE=224`
- [x] T007 [P] Create `src/types/index.ts` with all shared TypeScript interfaces matching `contracts/services.md`: `TrainingSample`, `ColorPrediction`, `ModelVersionMeta`, `BootstrapSessionState`, plus all custom Error classes

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure all user stories depend on. MUST be complete before any story work begins.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T008 Create Dexie.js database `src/db/index.ts`: define `AppDB` class with `samples` (++id, label, capturedAt, phase), `modelMeta` (id, isActive, trainedAt), and `bootstrap` (id) tables; export singleton `db`
- [x] T009 [P] Create `src/services/storage.service.ts`: implement `StorageService` interface — `saveSample()`, `deleteSample()`, `getSamples()`, `getSampleCountsByLabel()`, `getTotalSampleCount()`, `getBootstrapSession()`, `updateBootstrapSession()`, `requestPersistentStorage()`; use `db` from `src/db/index.ts`
- [x] T010 [P] Create `src/services/camera.service.ts`: implement `CameraService` interface — `startStream()` using `navigator.mediaDevices.getUserMedia`, `captureFrame()` resizing to 224×224 via OffscreenCanvas and encoding as JPEG Blob at quality 0.85, `stopStream()`, `isStreaming()`
- [x] T011 [P] Create `src/services/histogram.service.ts`: implement `HistogramService` interface — HSV 16-bin H-channel + S-channel histogram, L2-normalized, cosine similarity `predict()`, `canPredict()` check against stored samples
- [x] T012 Create `src/stores/samples.ts` Pinia store: expose `bootstrapSession` (reactive), `sampleCounts` (per label), actions `addSample()`, `removeSample()`, `loadBootstrapSession()`, `markBootstrapComplete()` — wraps `StorageService`
- [x] T013 Create `src/router/index.ts`: define routes for `/onboarding`, `/classify`, `/history`, `/train`; add navigation guard that redirects to `/onboarding` when `bootstrapSession.isComplete === false`
- [x] T014 [P] Configure `vite.config.ts`: add `vite-plugin-pwa` with `generateSW` mode, `maximumFileSizeToCacheInBytes: 20971520` (20 MB), `CacheFirst` runtime caching rules for `storage.googleapis.com/tfjs-models` and `tfhub.dev`; add `public/manifest.webmanifest` with app name, icons, `display: standalone`, `start_url: /`
- [x] T015 Create `src/App.vue` with `<RouterView>` and call `navigator.storage.persist()` on `onMounted`; initialize `samples` store on app start

**Checkpoint**: Database, storage, camera, router, and PWA config are all operational — user story work can begin.

---

## Phase 3: User Story 1 - Guided Initial Labeling / Bootstrap (Priority: P1) 🎯 MVP

**Goal**: User can complete the onboarding labeling flow, trigger initial training, and unlock the classifier.

**Independent Test**: Fresh-install simulation → walk all onboarding steps → verify classifier screen accessible.

### Tests for User Story 1

> **Write these tests FIRST, ensure they FAIL before implementation**

- [x] T016 [P] [US1] Unit tests for `StorageService` bootstrap operations in `tests/unit/services/storage.service.spec.ts`: test `saveSample()`, `deleteSample()`, `getBootstrapSession()`, `updateBootstrapSession()`, `requestPersistentStorage()` — use `fake-indexeddb/auto`
- [x] T017 [P] [US1] Unit tests for `samples` Pinia store in `tests/unit/stores/samples.store.spec.ts`: test `addSample()`, `removeSample()`, `markBootstrapComplete()`, `loadBootstrapSession()` state transitions
- [x] T018 [P] [US1] Integration test for onboarding flow in `tests/integration/onboarding.spec.ts`: simulate fresh install → add 15 samples → trigger training → assert `bootstrapSession.isComplete === true` and router redirects to `/classify`

### Implementation for User Story 1

- [x] T019 [P] [US1] Create `src/components/camera/CameraCapture.vue`: `<video>` element for live preview, capture button, emits `captured: Blob` event; shows error state with actionable message when camera permission denied; WCAG 2.1 AA keyboard accessible
- [x] T020 [P] [US1] Create `src/components/training/SampleCounter.vue`: displays "N of M samples collected" progress; accepts `current: number` and `required: number` props; renders a progress bar
- [x] T021 [P] [US1] Create `src/components/training/TrainingProgress.vue`: displays epoch-level progress bar; accepts `progress: number` (0–1) prop; shows "Training…" during active training and "Complete" on finish
- [x] T022 [US1] Create `src/services/trainer.service.ts` (bootstrap portion): `trainFromBootstrap(onProgress)` — load all samples from `StorageService`, decode JPEG Blobs via OffscreenCanvas, load MobileNet v2 alpha=0.25 via `@tensorflow-models/mobilenet`, extract 256-d embeddings, build and train Dense head, save model as `indexeddb://marker-head-v1`; wrap all TF.js ops in `tf.tidy()`; throw `InsufficientSamplesError` if below threshold
- [x] T023 [US1] Create `src/stores/trainer.ts` Pinia store: `isTraining` (ref), `progress` (ref 0–1), `lastModelMeta` (shallowRef); `trainBootstrap()` action calls `trainer.service.ts`, updates progress via callback; never `ref()` model objects — use `shallowRef`
- [x] T024 [US1] Create `src/views/OnboardingView.vue`: compose `CameraCapture`, `SampleCounter`, `TrainingProgress` and `ColorPicker` (from correction components); collect captures + label selections; show color picker after each capture; save samples via `samples` store; show "Start Training" button only when minimum reached; route to `/classify` on success; preserve partial progress across app restarts via `samples` store

**Checkpoint**: User Story 1 is fully functional and independently testable. Classification is now unlocked.

---

## Phase 4: User Story 2 - Color Identification from Photo (Priority: P2)

**Goal**: User captures a photo and receives a color classification with confidence within 3 seconds.

**Independent Test**: With bootstrapped model → capture photo of known-color marker → verify label + confidence displayed within 3 seconds; verify low-confidence prompt appears when confidence < 0.70.

### Tests for User Story 2

> **Write these tests FIRST, ensure they FAIL before implementation**

- [x] T025 [P] [US2] Unit tests for `HistogramService` in `tests/unit/services/histogram.service.spec.ts`: test `predict()` returns correct `classifierType: 'histogram'` and `confidence` range; test `canPredict()` false when no samples
- [x] T026 [P] [US2] Unit tests for `ClassifierService` in `tests/unit/services/classifier.service.spec.ts`: use `tf.setBackend('cpu')` + `beforeAll/afterEach tf.disposeVariables()`; test `predict()` returns `ColorPrediction` shape; test `isLowConfidence` flag set correctly at threshold; test `ClassifierNotReadyError` before `initialize()`
- [x] T027 [P] [US2] Unit tests for `classifier` Pinia store in `tests/unit/stores/classifier.store.spec.ts`: mock TF.js with `vi.mock`; test `initialize()` loads model; test `predict()` delegates to service and updates store state
- [x] T028 [P] [US2] Integration test for classification flow in `tests/integration/classification.spec.ts`: pre-seed a trained model in fake IndexedDB → capture mock photo → assert `ColorPrediction` returned with correct fields → assert `LowConfidencePrompt` visible when confidence < threshold

### Implementation for User Story 2

- [x] T029 [P] [US2] Create `src/services/classifier.service.ts`: lazy-load `@tensorflow/tfjs` via dynamic `import()` in `initialize()`; use `shallowRef` for model; load `indexeddb://marker-head-v{N}` model; `predict()` method runs inference, computes `isLowConfidence`, returns `ColorPrediction`; call `tf.tidy()` around all tensor ops; implement `dispose()`
- [x] T030 [US2] Create `src/stores/classifier.ts` Pinia store: `isReady` (ref), `lastPrediction` (ref `ColorPrediction | null`), model stored in `shallowRef` (NEVER `ref`); `initialize()` action lazy-loads service; `predict(imageSource)` action delegates to `ClassifierService` and updates `lastPrediction`
- [x] T031 [P] [US2] Create `src/components/classification/PredictionResult.vue`: displays color label (large), confidence percentage bar, ARIA label on bar; accepts `prediction: ColorPrediction` prop; applies color swatch matching the predicted label
- [x] T032 [P] [US2] Create `src/components/classification/LowConfidencePrompt.vue`: overlay/modal shown when `prediction.isLowConfidence`; displays predicted label with warning; includes "Confirm" and "Correct" buttons; keyboard accessible with focus trap; ARIA role="dialog"
- [x] T033 [US2] Create `src/views/ClassifyView.vue`: compose `CameraCapture`, `PredictionResult`, `LowConfidencePrompt`; call `classifier` store `initialize()` on `onMounted`; on capture → call `predict()` → show `PredictionResult`; if `isLowConfidence` show `LowConfidencePrompt`; "Confirm" saves sample as positive; "Correct" navigates to correction flow

**Checkpoint**: User Stories 1 AND 2 are independently functional and testable.

---

## Phase 5: User Story 3 - Manual Correction and Feedback (Priority: P3)

**Goal**: User can correct a wrong prediction, save it as a training sample, and view/delete sample history.

**Independent Test**: Trigger correction UI from ClassifyView → select color → verify sample saved in storage → open HistoryView → verify entry visible → delete entry → verify removed.

### Tests for User Story 3

> **Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T034 [P] [US3] Integration test for correction flow in `tests/integration/correction.spec.ts`: simulate low-confidence prediction → open ColorPicker → select correct color → assert `TrainingSample` saved with `phase: 'correction'` and correct label → assert confirmation shown

### Implementation for User Story 3

- [ ] T035 [P] [US3] Create `src/components/correction/ColorPicker.vue`: grid of 11 color swatches from `COLOR_VOCABULARY`; each swatch shows color name + filled color tile; emits `selected: string` on tap/click; keyboard navigable (arrow keys + Enter); WCAG AA contrast ratios on labels
- [ ] T036 [P] [US3] Create `src/components/history/SampleItem.vue`: shows thumbnail (from Blob URL), color label badge, capture date; "Delete" button with confirmation step; emits `deleted: number` (sample id); ARIA label on delete button
- [ ] T037 [P] [US3] Create `src/components/history/SampleList.vue`: virtualized or paginated list of `SampleItem` components; accepts `samples: TrainingSample[]` prop; emits `deleted: number`; shows empty state when no samples
- [ ] T038 [US3] Add correction save logic to `src/views/ClassifyView.vue`: when user selects a color from `ColorPicker`, call `samples` store `addSample()` with `phase: 'correction'`; show confirmation with the corrected label and original prediction side-by-side
- [ ] T039 [US3] Create `src/views/HistoryView.vue`: load all samples via `samples` store; render `SampleList`; handle `deleted` event by calling `removeSample()`; show "Model may be outdated — retrain to apply changes" banner when any sample deleted since last training date (compare `capturedAt` of deleted samples vs. last `ModelVersion.trainedAt`)

**Checkpoint**: User Stories 1, 2, AND 3 independently functional. Corrections are saved and history is manageable.

---

## Phase 6: User Story 4 - Model Retraining and Improvement (Priority: P4)

**Goal**: User triggers local retraining from accumulated corrections; updated model is immediately active.

**Independent Test**: Pre-seed 20 correction samples → trigger retrain → assert new `ModelVersion` saved → assert `classifier` store uses new model → assert previous model retained as fallback.

### Tests for User Story 4

> **Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T040 [P] [US4] Unit tests for `TrainerService` retrain path in `tests/unit/services/trainer.service.spec.ts`: use `tf.setBackend('cpu')`; test `retrain()` produces a new model version; test `InsufficientSamplesError` thrown below threshold; test `canTrain()` returns correct boolean; test previous model preserved on failure
- [ ] T041 [P] [US4] Unit tests for `trainer` Pinia store in `tests/unit/stores/trainer.store.spec.ts`: mock `TrainerService`; test `retrain()` action updates `isTraining`, `progress`, `lastModelMeta`; test error state sets `isTraining=false` and preserves previous meta
- [ ] T042 [P] [US4] Integration test for retraining flow in `tests/integration/retraining.spec.ts`: pre-seed 20 correction samples + trained model → call `retrain()` → assert new IndexedDB model entry → assert `classifierStore.isReady` still true → assert fallback model still present

### Implementation for User Story 4

- [ ] T043 [US4] Add `retrain(onProgress)` method to `src/services/trainer.service.ts`: load all samples (bootstrap + correction), decode, run model.fit() on existing head architecture with Adam lr=0.0001 (fine-tuning), save as `indexeddb://marker-head-v{N+1}`; implement `getMinimumSampleRequirement()` and `canTrain('retrain')`
- [ ] T044 [US4] Implement model version management in `src/services/trainer.service.ts`: after successful save, set new model as active in `modelMeta` table, set previous as fallback; delete any versions older than the fallback (MAX_MODEL_VERSIONS=2 enforced)
- [ ] T045 [US4] Implement fallback model restore in `src/services/trainer.service.ts`: if `retrain()` throws `TrainingError`, the previous active model MUST remain loaded in `ClassifierService` unchanged; add `restoreFallback()` helper that loads the fallback `ModelVersion` from IndexedDB
- [ ] T046 [US4] Create `src/views/TrainView.vue`: show current model info (`trainedAt`, `sampleCount`); show new-sample count since last training; "Retrain Model" button (disabled if `canTrain('retrain')` is false, with reason shown); show `TrainingProgress` during training; on success show updated model info and "Model updated" confirmation; on failure show actionable error with retry option

**Checkpoint**: All four user stories independently functional. The full learning loop is closed.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Quality, accessibility, and constitution compliance across all stories.

- [ ] T047 [P] Audit all interactive components for WCAG 2.1 AA: verify `aria-label` on icon-only buttons, focus traps in modals, keyboard navigation for `ColorPicker` (arrow keys), color swatch contrast ratios ≥ 4.5:1
- [ ] T048 [P] Audit all error states for actionable messages: camera denied → "Camera access denied. Enable camera permission in browser settings and reload."; storage full → "Device storage is full. Free space and try again."; training failed → "Training failed. Your samples are safe — tap Retry to try again."
- [ ] T049 [P] Add `tf.memory()` leak check in development mode: log tensor count after each `predict()` call in `src/services/classifier.service.ts` when `import.meta.env.DEV` is true
- [ ] T050 Run `quickstart.md` validation checklist end-to-end and fix any failing items
- [ ] T051 [P] Run `npm run test:coverage` and ensure all coverage thresholds ≥ 80% are met; fix any gaps

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately; all T001–T007 parallelizable after T001
- **Foundational (Phase 2)**: Depends on Phase 1 completion — BLOCKS all user stories
- **US1 (Phase 3)**: Depends on Phase 2 — T022 (trainer service) depends on T008, T009; T024 (view) depends on T019–T023
- **US2 (Phase 4)**: Depends on Phase 2 + Phase 3 (bootstrapped model); T033 depends on T029, T030, T031
- **US3 (Phase 5)**: Depends on Phase 2 + Phase 4 (correction saved alongside classification)
- **US4 (Phase 6)**: Depends on Phase 2 + Phase 5 (retrains correction samples); T043 depends on T022
- **Polish (Phase 7)**: Depends on all user story phases complete

### Within Each Phase

- Tests MUST be written and FAIL before implementation tasks in that story
- Services before stores; stores before views
- `StorageService` and `CameraService` (T009, T010) before any component that uses them
- `TrainerService` bootstrap (T022) before retrain extension (T043)

### Parallel Opportunities

- All Phase 1 tasks (T002–T007) can run in parallel after T001
- All Phase 2 tasks (T009–T011) can run in parallel after T008
- Within each user story: all [P]-marked tasks can run in parallel
- Across stories (if team): US2 and US3 work can proceed in parallel after Phase 3 completes

---

## Parallel Execution Examples

### Phase 2 Parallel Example (Foundational)

```bash
# After T008 (DB) completes, launch in parallel:
Task: "Create StorageService in src/services/storage.service.ts"         # T009
Task: "Create CameraService in src/services/camera.service.ts"           # T010
Task: "Create HistogramService in src/services/histogram.service.ts"     # T011
Task: "Configure vite.config.ts with PWA plugin"                         # T014
```

### Phase 3 Parallel Example (US1)

```bash
# Tests and components can be written in parallel:
Task: "Unit tests for StorageService in tests/unit/services/storage.service.spec.ts"  # T016
Task: "Unit tests for samples store in tests/unit/stores/samples.store.spec.ts"       # T017
Task: "Create CameraCapture.vue in src/components/camera/"               # T019
Task: "Create SampleCounter.vue in src/components/training/"             # T020
Task: "Create TrainingProgress.vue in src/components/training/"          # T021
```

### Phase 4 Parallel Example (US2)

```bash
# Tests and components can be written in parallel:
Task: "Unit tests for ClassifierService in tests/unit/services/"         # T026
Task: "Unit tests for classifier store in tests/unit/stores/"            # T027
Task: "Create PredictionResult.vue in src/components/classification/"    # T031
Task: "Create LowConfidencePrompt.vue in src/components/classification/" # T032
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks everything)
3. Complete Phase 3: User Story 1 (onboarding + bootstrap)
4. **STOP and VALIDATE**: Walk the onboarding flow, confirm training completes, confirm `/classify` is reachable
5. Demo: The app can collect samples and produce a first model

### Incremental Delivery

1. Setup + Foundational → Core infrastructure ready
2. US1 → User can bootstrap a model (MVP: training capability)
3. US2 → User can classify markers (core value proposition unlocked)
4. US3 → User can correct and build history (learning loop input)
5. US4 → User can retrain and improve (learning loop closed)
6. Polish → Production-quality accessibility, error UX, coverage compliance

---

## Notes

- `[P]` tasks = different files, no inter-dependencies within the phase
- `[Story]` label maps every implementation task to its user story
- **CRITICAL**: Never use `ref()` for TF.js model objects — use `shallowRef()` always
- **CRITICAL**: Always wrap TF.js tensor operations in `tf.tidy()` to prevent leaks
- Tests use `tf.setBackend('cpu')` (no WebGL in jsdom) and `fake-indexeddb/auto`
- Commit after each phase checkpoint; validate story independently before moving on
