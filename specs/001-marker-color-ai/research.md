# Research: Local AI Marker Color Classifier

**Branch**: `001-marker-color-ai` | **Date**: 2026-03-12
**Phase**: 0 — Technical unknowns resolution

---

## 1. Model Architecture for Color Classification with Few Samples

**Decision**: MobileNet v2 alpha=0.25 transfer learning as primary classifier;
HSV 16-bin histogram as cold-start fallback for the bootstrap phase.

**Rationale**:
The user starts with zero labeled samples and must bootstrap via an onboarding flow. Two
complementary approaches are combined:

- **HSV histogram (0–10 samples/class)**: Pure-JS, <1 KB, runs in <50 ms.
  Computes a 16-bin H-channel + S-channel L2-normalized histogram and uses cosine
  similarity. Sufficient for the very early bootstrap phase. Accuracy: 70–85%.
- **MobileNet v2 alpha=0.25 head (≥20 samples/class)**: Freeze the pre-trained
  MobileNet base, extract 256-d embedding per image via `mobilenet.infer(img, true)`,
  train a shallow head: `[Dense(128, relu), Dropout(0.2), Dense(numClasses, softmax)]`
  with Adam lr=0.001, categoricalCrossentropy. Model size: 3.6 MB. Inference time:
  ~25 ms on mobile WebGL. Accuracy at 20 samples/class: 80–88%; at 50+: 88–94%.

**Accuracy by sample count (color classification, 6–11 classes)**:

| Samples/class | Accuracy | Notes |
|---|---|---|
| 1–5 | 40–60% | Histogram only; high variance |
| 10–15 | 65–75% | Histogram; similar colors (red/orange) unreliable |
| 20–30 | 80–88% | MobileNet head; reliable for distinct colors |
| 50–80 | 88–94% | Reliable across lighting variation |
| 100+ | 92–96% | Plateau; diminishing returns |
| 500 (target) | 94–97% | Well past reliability threshold |

**Alternatives considered**:
- MobileNet v3 / EfficientLite: Not yet available in `@tensorflow-models/mobilenet` without
  the raw WASM tflite runtime (additional 2 MB + complexity). Rejected.
- KNN classifier (ml5.js): Simple but cannot benefit from gradient-based retraining.
  Rejected for the retraining requirement.

---

## 2. TF.js Model Persistence in IndexedDB

**Decision**: Use TF.js built-in `indexeddb://` URL scheme for classifier head weights.
Do NOT save the MobileNet base to IndexedDB — cache it via service worker instead.

**API**:
```js
// Save
await model.save('indexeddb://marker-head-v1');

// Load
const model = await tf.loadLayersModel('indexeddb://marker-head-v1');

// List / remove
const models = await tf.io.listModels();
await tf.io.removeModel('indexeddb://marker-head-v1');
```

TF.js writes to a browser-managed IndexedDB database named `tensorflowjs` (separate from
the app's own Dexie.js database).

**Storage limits**:
- Chrome/Edge: up to 60% of total disk per origin
- Firefox: 10% of disk or 10 GiB
- Safari: ~60% of disk in standalone PWA mode

**Practical guidance**: Head model weights are ~500 KB–2 MB — trivially small.
Always wrap `model.save()` in try/catch for `QuotaExceededError`. Call
`navigator.storage.persist()` on first launch to request durable (non-evictable) storage.
Keep at most 2 model versions (active + previous fallback) to conserve space.

---

## 3. Training Image Storage in IndexedDB

**Decision**: Store training images as JPEG Blobs in Dexie.js v4. Decode on-demand
during training via OffscreenCanvas + `tf.browser.fromPixels()`.

**Format comparison**:

| Format | Size (224×224) | 500 samples | Notes |
|---|---|---|---|
| Float32 tensor | ~600 KB | ~300 MB | Too large |
| Uint8 ImageData | ~150 KB | ~75 MB | Borderline |
| PNG Blob | ~50–150 KB | ~25–75 MB | Lossless but large |
| **JPEG Blob (q=0.85)** | **~10–40 KB** | **~5–20 MB** | Recommended |

**Library**: Dexie.js v4 (current stable). Chosen over `idb` for typed schema
versioning and bulk operations. Over raw IndexedDB for developer ergonomics.

**Schema**:
```ts
interface TrainingSample {
  id?: number;
  label: string;         // color name from vocabulary
  imageBlob: Blob;       // JPEG, 224×224
  capturedAt: number;    // Date.now()
  phase: 'bootstrap' | 'correction'; // origin of this sample
  embeddingJson?: string; // optional cached 256-d MobileNet embedding
}
// Dexie table: '++id, label, capturedAt, phase'
```

**Training loop pattern**: Bulk-load blobs → decode each via OffscreenCanvas →
convert to tensor with `tf.browser.fromPixels()` → wrap in `tf.tidy()` to prevent
leaks → pass batch to `model.fit()`.

---

## 4. Vue 3 + TF.js Integration Pattern

**Decision**: Lazy-load TF.js via dynamic `import()` in Pinia store actions.
Use `shallowRef` for all model references. Never store tensors in Vue reactive state.

**Key rules**:
- `shallowRef` (NOT `ref`) for `tf.LayersModel` objects. Vue's deep `Proxy` wrapping
  corrupts TF.js tensor internal references.
- TF.js loaded once via `const tf = await import('@tensorflow/tfjs')` in the store
  init action; subsequent calls reuse the cached module.
- Base MobileNet loaded in a non-reactive module-level variable:
  `let mobileNetBase: MobileNet | null = null;`
- All inference and training functions wrapped in `tf.tidy()`.
- Run `tf.memory()` in dev console during development to verify zero tensor leaks.

---

## 5. PWA + Workbox Cache Strategy for TF.js

**Decision**: `CacheFirst` for CDN-hosted model files with 20 MB size limit override.
Service worker does not touch IndexedDB (managed by browser/TF.js natively).

**Critical config**:
- Override Workbox's default 2 MB `maximumFileSizeToCacheInBytes` to 20 MB to
  accommodate TF.js weight shards.
- Apply `cacheableResponse: { statuses: [0, 200] }` to handle opaque cross-origin
  responses from `storage.googleapis.com` and `tfhub.dev`.
- Use `autoUpdate` registration for seamless SW updates.

**What the SW caches**: App shell (HTML/CSS/JS chunks), MobileNet model JSON + bins
from CDN. **What the SW does NOT cache**: IndexedDB data (browser-managed).

---

## 6. Testing Strategy for TF.js + Vue

**Decision**: Two-tier approach — real CPU backend for service tests; `vi.mock` for
store/component tests.

**Service tests** (classifier, trainer, histogram services):
```ts
// Force CPU backend in jsdom environment (WebGL not available in tests)
beforeAll(async () => {
  await tf.setBackend('cpu');
  await tf.ready();
});
afterEach(() => tf.disposeVariables());
```

**Store/component tests** (Pinia stores, Vue components):
```ts
vi.mock('@tensorflow/tfjs', () => ({ /* minimal stub */ }));
```

**IndexedDB**: Use `fake-indexeddb/auto` — patches `global.indexedDB` and works
transparently with Dexie.js without any Dexie-specific config.

---

## 7. Minimum Samples for Reliable Classification

**Decision**: Bootstrap onboarding requires minimum **15 samples/class** (onboarding
gate); production target is **50 samples/class** for the success criterion SC-003 (85%).

**Rationale**: Teachable Machine (Google) uses the same MobileNet v1 alpha=0.25
architecture and achieves 80–88% with 20–30 samples/class on color-distinct tasks.
The bootstrap minimum of 15 balances onboarding friction against early accuracy.
Lighting variation is more important than raw sample count above ~50/class.

---

## Summary Decision Table

| Topic | Decision | Key Versions |
|---|---|---|
| Base model | MobileNet v2 alpha=0.25 | `@tensorflow-models/mobilenet` v2.1.x |
| Cold-start fallback | HSV 16-bin histogram, cosine similarity | Pure JS |
| Classifier head | Dense(128,relu) + Dropout(0.2) + Dense(N,softmax) | Adam lr=0.001 |
| Model persistence | `model.save('indexeddb://marker-head-v1')` | TF.js built-in |
| Training image storage | JPEG Blob + Dexie.js v4 | Dexie 4.x |
| Vue integration | `shallowRef` + Pinia + dynamic import | Vue 3, Pinia 2 |
| PWA caching | CacheFirst for CDN models, 20 MB limit | vite-plugin-pwa + Workbox 7 |
| Unit testing | `tf.setBackend('cpu')` + `fake-indexeddb/auto` | Vitest 1.x |
| Bootstrap minimum | 15 samples/class | — |
| Production target | 50 samples/class for SC-003 (85% accuracy) | — |
