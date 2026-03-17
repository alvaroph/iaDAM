# Quickstart: Local AI Marker Color Classifier

**Branch**: `001-marker-color-ai` | **Date**: 2026-03-12

---

## Prerequisites

- Node.js ≥ 20 LTS
- npm ≥ 10 (or pnpm ≥ 9)
- Modern browser with WebGL support (Chrome 90+, Firefox 90+, Safari 15+)
- A device with a camera (for onboarding) OR a set of test marker images

---

## Install & Run (Development)

```bash
# Install dependencies
npm install

# Start the Vite dev server
npm run dev

# Open in browser (HTTP required for camera access)
# http://localhost:5173
```

**IMPORTANT**: Camera access (`getUserMedia`) requires a secure context.
The Vite dev server serves over HTTP on `localhost`, which browsers treat as secure.
If testing on a real mobile device, you must either:
- Use `npm run dev -- --host` and access via the local network IP over HTTPS, or
- Use `ngrok` or a similar tunnel to get an HTTPS URL.

---

## First-Run: Onboarding Flow

1. Open the app. You will be redirected to the **Onboarding** screen.
2. The app has no model on first launch — you must complete the labeling session.
3. For each color in the vocabulary:
   - Point the camera at a marker of that color.
   - Tap **Capture**.
   - The app assigns a color label — confirm or select the correct one.
   - Repeat until the progress bar shows the minimum reached (default: 15 samples/class).
4. Tap **Train Initial Model**.
5. Wait for training to complete (~10–30 seconds on desktop WebGL).
6. The classifier is now available. You will be redirected to the **Classify** screen.

---

## Running Tests

```bash
# All tests (unit + integration)
npm run test

# Watch mode
npm run test:watch

# Coverage report (must meet ≥80% threshold to pass)
npm run test:coverage
```

**Note**: Tests use the TF.js CPU backend and `fake-indexeddb`. No real camera or
IndexedDB is required. WebGL is NOT used in tests.

---

## Building for Production (PWA)

```bash
npm run build
```

This generates:
- `dist/` — optimized production build
- `dist/sw.js` — Workbox service worker
- `dist/manifest.webmanifest` — PWA manifest

**Preview the production build locally**:
```bash
npm run preview
```

---

## PWA Installation

After opening the production build in a supported browser:
- Chrome/Edge: Click the install icon in the address bar, or use **⋮ → Install app**.
- Safari (iOS): **Share → Add to Home Screen**.
- Firefox: Not all versions support install prompts; use the app in browser tab.

Once installed, the app runs fully offline (camera + classification + training).

---

## Key Configuration

All configuration constants live in `src/config.ts`:

```ts
export const CONFIG = {
  // Confidence below this triggers low-confidence prompt
  CONFIDENCE_THRESHOLD: 0.70,

  // Minimum labeled samples per class for bootstrap to unlock training
  BOOTSTRAP_MIN_SAMPLES_PER_CLASS: 15,

  // Model ID prefix for IndexedDB persistence
  MODEL_ID_PREFIX: 'marker-head',

  // Maximum model versions retained (active + fallback)
  MAX_MODEL_VERSIONS: 2,

  // JPEG quality for stored training images (0–1)
  IMAGE_JPEG_QUALITY: 0.85,

  // MobileNet input size (do not change without retraining)
  IMAGE_SIZE: 224,
};
```

---

## Validation Checklist (run after implementation)

- [ ] App loads in < 2 seconds (TF.js deferred via dynamic import)
- [ ] Camera stream starts within 2 seconds of permission grant
- [ ] Onboarding progress counter increments correctly after each capture
- [ ] Training completes without browser freeze (main thread not blocked)
- [ ] Classification result appears within 3 seconds of capture
- [ ] Low-confidence indicator appears when confidence < 0.70
- [ ] Correction UI shows all 11 colors
- [ ] Corrected sample appears in History view
- [ ] Sample can be deleted from History; deletion does NOT change active model
- [ ] Retraining completes and new model is immediately active
- [ ] App functions fully offline (disable network in DevTools → still classifies)
- [ ] `navigator.storage.persist()` granted on first launch (check Application tab)
- [ ] `tf.memory()` shows 0 leaked tensors after classification session
- [ ] `npm run test:coverage` passes ≥ 80% threshold
