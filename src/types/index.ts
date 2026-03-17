export interface TrainingSample {
  id?: number;
  label: string;
  imageBlob: Blob;
  capturedAt: number;
  phase: 'bootstrap' | 'correction';
  embeddingJson?: string;
}

export interface ColorPrediction {
  predictedLabel: string;
  confidence: number;
  isLowConfidence: boolean;
  allScores: Record<string, number>;
  modelVersion: string;
  classifierType: 'histogram' | 'mobilenet';
}

export interface ModelVersionMeta {
  id: string;
  isActive: boolean;
  trainedAt: number;
  sampleCount: number;
  classLabels: string[];
  accuracyEstimate?: number;
}

export interface BootstrapSessionState {
  id: 1;
  isComplete: boolean;
  samplesCollected: number;
  minimumRequired: number;
  startedAt: number;
  completedAt?: number;
}

export class ClassifierNotReadyError extends Error {
  constructor() { super('Classifier not initialized. Call initialize() first.'); }
}

export class InsufficientSamplesError extends Error {
  readonly required: number;
  readonly current: number;
  constructor(required: number, current: number) {
    super(`Need ${required} samples, have ${current}`);
    this.required = required;
    this.current = current;
  }
}

export class TrainingError extends Error {}
export class StorageQuotaError extends Error {}

export class SampleNotFoundError extends Error {
  readonly id: number;
  constructor(id: number) { super(`Sample ${id} not found`); this.id = id; }
}

export class CameraPermissionDeniedError extends Error {}
export class CameraNotAvailableError extends Error {}
export class NoReferenceSamplesError extends Error {}
