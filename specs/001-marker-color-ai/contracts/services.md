# Service Interface Contracts

**Branch**: `001-marker-color-ai` | **Date**: 2026-03-12
**Scope**: Public TypeScript interfaces for each application service layer.

These contracts define the API surface that Vue components and Pinia stores depend on.
Implementation details (TF.js internals, Dexie queries) are encapsulated behind these
interfaces.

---

## ClassifierService

Provides color prediction from a captured image. Abstracts the two-tier classifier
(HSV histogram for cold-start; MobileNet head when sufficient samples exist).

```ts
interface ClassifierService {
  /**
   * Initialize the classifier. Loads the active model from IndexedDB if one exists.
   * MUST be called before predict(). Idempotent — safe to call multiple times.
   * Resolves when ready; rejects if model cannot be loaded and no fallback is available.
   */
  initialize(): Promise<void>;

  /**
   * Classify the color of a marker in the provided image element.
   * @param imageSource - HTMLVideoElement (live camera) or HTMLCanvasElement (captured frame)
   * @returns ColorPrediction with label, confidence score, and all class scores
   * @throws ClassifierNotReadyError if initialize() has not completed
   */
  predict(imageSource: HTMLVideoElement | HTMLCanvasElement): Promise<ColorPrediction>;

  /**
   * Returns true if a trained model is available and predict() can be called.
   */
  isReady(): boolean;

  /**
   * Confidence threshold below which a prediction is flagged as low-confidence.
   * Default: 0.70. Configurable via app settings.
   */
  readonly confidenceThreshold: number;

  /**
   * Release TF.js memory used by the loaded model. Call when the classifier is
   * no longer needed (e.g., on component unmount in non-persistent views).
   */
  dispose(): void;
}

interface ColorPrediction {
  predictedLabel: string;
  confidence: number;          // [0, 1]
  isLowConfidence: boolean;    // confidence < confidenceThreshold
  allScores: Record<string, number>; // label → probability for all classes
  modelVersion: string;        // e.g., 'marker-head-v3' or 'histogram'
  classifierType: 'histogram' | 'mobilenet';
}

class ClassifierNotReadyError extends Error {}
```

---

## TrainerService

Manages model training and retraining from stored samples. All training runs
asynchronously and MUST NOT block the main thread.

```ts
interface TrainerService {
  /**
   * Run the initial training from bootstrap samples. Builds the first model.
   * @param onProgress - Callback invoked each epoch with progress [0, 1]
   * @returns Metadata for the newly created ModelVersion
   * @throws InsufficientSamplesError if minimum threshold not met
   * @throws TrainingError on failure (previous model state is preserved)
   */
  trainFromBootstrap(onProgress: (progress: number) => void): Promise<ModelVersionMeta>;

  /**
   * Retrain the active model incorporating new correction samples.
   * The previous model remains active until this resolves successfully.
   * @param onProgress - Callback invoked each epoch with progress [0, 1]
   * @returns Metadata for the updated ModelVersion
   * @throws InsufficientSamplesError if minimum new samples threshold not met
   * @throws TrainingError on failure (active model unchanged)
   */
  retrain(onProgress: (progress: number) => void): Promise<ModelVersionMeta>;

  /**
   * Minimum number of labeled samples required across all classes before
   * training is permitted. Returns the per-class minimum × number of classes.
   */
  getMinimumSampleRequirement(): number;

  /**
   * Returns true if the current sample count meets the minimum requirement
   * for the given operation.
   */
  canTrain(operation: 'bootstrap' | 'retrain'): Promise<boolean>;
}

interface ModelVersionMeta {
  id: string;
  trainedAt: number;
  sampleCount: number;
  classLabels: string[];
  accuracyEstimate?: number;
}

class InsufficientSamplesError extends Error {
  readonly required: number;
  readonly current: number;
}
class TrainingError extends Error {}
```

---

## StorageService

Manages persistence of training samples in IndexedDB (Dexie.js). Abstracts all
direct database access.

```ts
interface StorageService {
  /**
   * Save a new training sample (photo + label).
   * @param imageBlob - JPEG Blob at 224×224 resolution
   * @param label - Color name from ColorVocabulary
   * @param phase - 'bootstrap' (onboarding) or 'correction' (post-onboarding)
   * @returns The auto-assigned ID of the saved sample
   * @throws StorageQuotaError if device storage is full
   */
  saveSample(imageBlob: Blob, label: string, phase: 'bootstrap' | 'correction'): Promise<number>;

  /**
   * Delete a single training sample by ID (FR-013).
   * Deletion does NOT trigger automatic retraining.
   * @throws SampleNotFoundError if ID does not exist
   */
  deleteSample(id: number): Promise<void>;

  /**
   * Retrieve all training samples, optionally filtered by label and/or phase.
   */
  getSamples(filter?: { label?: string; phase?: 'bootstrap' | 'correction' }): Promise<TrainingSample[]>;

  /**
   * Count of samples per label. Used to check minimum requirements.
   */
  getSampleCountsByLabel(): Promise<Record<string, number>>;

  /**
   * Total number of training samples across all labels.
   */
  getTotalSampleCount(): Promise<number>;

  /**
   * Bootstrap session state.
   */
  getBootstrapSession(): Promise<BootstrapSessionState>;
  updateBootstrapSession(patch: Partial<BootstrapSessionState>): Promise<void>;

  /**
   * Request durable (non-evictable) storage permission from the browser.
   * Should be called once on first launch.
   * @returns true if granted, false if denied or unsupported
   */
  requestPersistentStorage(): Promise<boolean>;
}

interface TrainingSample {
  id: number;
  label: string;
  imageBlob: Blob;
  capturedAt: number;
  phase: 'bootstrap' | 'correction';
  embeddingJson?: string;
}

interface BootstrapSessionState {
  id: 1;
  isComplete: boolean;
  samplesCollected: number;
  minimumRequired: number;
  startedAt: number;
  completedAt?: number;
}

class StorageQuotaError extends Error {}
class SampleNotFoundError extends Error {
  readonly id: number;
}
```

---

## CameraService

Wraps the browser MediaDevices API for camera capture.

```ts
interface CameraService {
  /**
   * Request camera access and start the video stream.
   * @param videoElement - The <video> element to attach the stream to
   * @param facingMode - 'environment' (rear camera, default) or 'user' (front)
   * @throws CameraPermissionDeniedError if the user denies permission
   * @throws CameraNotAvailableError if no camera is present
   */
  startStream(videoElement: HTMLVideoElement, facingMode?: 'environment' | 'user'): Promise<void>;

  /**
   * Capture the current video frame as a JPEG Blob, resized to 224×224 px.
   * @param videoElement - The live <video> element
   */
  captureFrame(videoElement: HTMLVideoElement): Promise<Blob>;

  /**
   * Stop the active camera stream and release the device.
   */
  stopStream(): void;

  /**
   * True if a stream is currently active.
   */
  isStreaming(): boolean;
}

class CameraPermissionDeniedError extends Error {}
class CameraNotAvailableError extends Error {}
```

---

## HistogramService

Provides the cold-start HSV-based color classification fallback. Used when fewer
than 20 samples/class are available and no trained model exists yet.

```ts
interface HistogramService {
  /**
   * Classify marker color using HSV histogram and cosine similarity.
   * Only uses stored bootstrap samples as reference histograms.
   * @param imageBlob - JPEG Blob to classify
   * @returns ColorPrediction (classifierType: 'histogram')
   * @throws NoReferenceSamplesError if no labeled samples exist yet
   */
  predict(imageBlob: Blob): Promise<ColorPrediction>;

  /**
   * True if enough reference samples exist to attempt histogram classification.
   * Requires at least 1 sample for any label.
   */
  canPredict(): Promise<boolean>;
}

class NoReferenceSamplesError extends Error {}
```
