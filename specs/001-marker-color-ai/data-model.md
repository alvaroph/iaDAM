# Data Model: Local AI Marker Color Classifier

**Branch**: `001-marker-color-ai` | **Date**: 2026-03-12

---

## Entities

### TrainingSample

Represents a single labeled photograph of a marker used to train or retrain the classifier.

| Field | Type | Constraints |
|-------|------|-------------|
| `id` | `number` (auto-increment) | Primary key, auto-assigned by Dexie.js |
| `label` | `string` | MUST be a value from `ColorVocabulary.colors`; indexed |
| `imageBlob` | `Blob` | JPEG format, resized to 224×224 px before storage; required |
| `capturedAt` | `number` | Unix timestamp (`Date.now()`); indexed; required |
| `phase` | `'bootstrap' \| 'correction'` | `bootstrap` = collected during onboarding; `correction` = user-corrected during normal use |
| `embeddingJson` | `string \| undefined` | Optional JSON-serialized 256-d Float32Array; cached MobileNet embedding to speed up retraining |

**Indexes**: `id` (PK), `label`, `capturedAt`, `phase`

**State transitions**:
- Created during onboarding (`phase: 'bootstrap'`) or after user corrects a prediction (`phase: 'correction'`).
- May be deleted by the user individually (FR-013).
- Deletion does NOT immediately affect the active model — user must retrain to reflect removal.

**Validation rules**:
- `label` MUST be a member of the active `ColorVocabulary.colors` array.
- `imageBlob` MUST have MIME type `image/jpeg`.
- `capturedAt` MUST be ≤ current timestamp.

---

### ColorPrediction

Represents the output of the classifier for a single captured photo. Ephemeral (not persisted
to IndexedDB; exists only in application memory during a classification session).

| Field | Type | Constraints |
|-------|------|-------------|
| `predictedLabel` | `string` | A member of `ColorVocabulary.colors` |
| `confidence` | `number` | Float in range [0, 1]; confidence score from model softmax output |
| `isLowConfidence` | `boolean` | `true` if `confidence < confidenceThreshold` |
| `allScores` | `Record<string, number>` | Full softmax probability for each color class |
| `modelVersion` | `string` | ID of the model version that produced this prediction |
| `classifierType` | `'histogram' \| 'mobilenet'` | Which classifier produced this result |

---

### ModelVersion

Represents a saved snapshot of the classifier head model.

| Field | Type | Constraints |
|-------|------|-------------|
| `id` | `string` | Format: `marker-head-v{N}` (e.g., `marker-head-v3`) |
| `isActive` | `boolean` | Exactly one ModelVersion MUST be active at any time |
| `trainedAt` | `number` | Unix timestamp |
| `sampleCount` | `number` | Total training samples used; ≥ minimum threshold |
| `classLabels` | `string[]` | Ordered list of color labels the model was trained on |
| `accuracyEstimate` | `number \| undefined` | Optional: accuracy on held-out validation split (0–1) |

**Storage**: Persisted via TF.js `model.save('indexeddb://marker-head-v{N}')`.
Metadata (all fields except model weights) stored in Dexie.js `modelVersions` table.

**Retention policy**: At most 2 versions retained (active + 1 previous fallback).
Older versions are deleted before saving a new one.

---

### BootstrapSession

Tracks the state of the first-launch onboarding flow. Exactly one record exists per
device install; created on first launch and marked complete after initial training.

| Field | Type | Constraints |
|-------|------|-------------|
| `id` | `1` (singleton) | Fixed ID = 1 |
| `isComplete` | `boolean` | `false` until initial training completes successfully |
| `samplesCollected` | `number` | Count of labeled samples collected so far |
| `minimumRequired` | `number` | Minimum samples needed to unlock initial training (default: 15 per class × N classes configured) |
| `startedAt` | `number` | Unix timestamp of first app launch |
| `completedAt` | `number \| undefined` | Set when initial training succeeds |

---

### ColorVocabulary

Defines the fixed set of color names the system can classify and present to users.
Singleton; hardcoded at build time (not stored in IndexedDB).

| Field | Type | Value |
|-------|------|-------|
| `colors` | `string[]` | `['red','orange','yellow','green','blue','purple','pink','brown','black','white','grey']` |
| `count` | `number` | `11` |

**Extension rule**: Colors may be added in future versions but MUST NOT be removed
(removing a color would invalidate existing training samples with that label).

---

## Relationships

```
BootstrapSession (1) ──── has many ────> TrainingSample (phase='bootstrap')
User correction ──────── creates ──────> TrainingSample (phase='correction')
TrainingSample[] ─────── trains ───────> ModelVersion
ModelVersion (active) ── produces ─────> ColorPrediction
ColorVocabulary ─────── constrains ────> TrainingSample.label
ColorVocabulary ─────── constrains ────> ColorPrediction.predictedLabel
```

---

## IndexedDB Schema (Dexie.js v4)

**Database name**: `MarkerClassifierDB`

| Table | Key | Indexes | Notes |
|-------|-----|---------|-------|
| `samples` | `++id` | `label`, `capturedAt`, `phase` | Training images |
| `modelMeta` | `id` | `isActive`, `trainedAt` | ModelVersion metadata |
| `bootstrap` | `id` | — | Single-row session state |

**Separate TF.js database**: `tensorflowjs` (browser-managed, do not access directly).
Stores `marker-head-v{N}` model topology + weight shards.

---

## State Machine: BootstrapSession

```
[First Launch]
     │
     ▼
 COLLECTING_SAMPLES
  (isComplete=false, samplesCollected < minimumRequired)
     │
     │  User provides enough labeled samples
     ▼
 READY_TO_TRAIN
  (isComplete=false, samplesCollected >= minimumRequired)
     │
     │  User initiates training
     ▼
 TRAINING_IN_PROGRESS
     │
     ├──(failure)──> READY_TO_TRAIN (samples preserved, retry available)
     │
     └──(success)──> COMPLETE
                     (isComplete=true, completedAt set)
                     → Classification unlocked
```

---

## State Machine: ModelVersion (retraining)

```
[ACTIVE model exists]
      │
      │  User triggers retraining
      ▼
 TRAINING_IN_PROGRESS
  (active model unchanged during training)
      │
      ├──(failure)──> ACTIVE (unchanged; previous model still serves)
      │
      └──(success)──> SAVING
                          │
                          ▼
                     NEW model = ACTIVE
                     PREVIOUS model = FALLBACK
                     OLDER models = DELETED
```
