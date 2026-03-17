// Type-only import — TF.js is lazy-loaded at runtime via dynamic import in initialize()
import type * as TF from '@tensorflow/tfjs';
import type { ColorPrediction } from '../types';
import { ClassifierNotReadyError } from '../types';
import { CONFIG } from '../config';
import { db } from '../db';
import { HistogramService } from './histogram.service';

type MobileNetModel = {
  infer(
    x: TF.Tensor3D | TF.Tensor4D,
    embedding?: boolean,
  ): TF.Tensor | TF.Tensor[];
};

export class ClassifierService {
  private _initialized = false;
  private tfLib: typeof TF | null = null;
  private headModel: TF.LayersModel | null = null;
  private mobileNetModel: MobileNetModel | null = null;
  private activeModelVersion: string | null = null;
  private histogramService: HistogramService;
  readonly confidenceThreshold: number = CONFIG.CONFIDENCE_THRESHOLD;

  constructor() {
    this.histogramService = new HistogramService();
  }

  /**
   * Initialize the classifier. Loads the active model from IndexedDB if one exists.
   * MUST be called before predict(). Idempotent — safe to call multiple times.
   */
  async initialize(): Promise<void> {
    if (this._initialized) return;

    const metas = await db.modelMeta.toArray();
    const activeMeta = metas.find((m) => m.isActive);

    if (activeMeta) {
      this.tfLib = await import('@tensorflow/tfjs');
      await this.tfLib.setBackend('webgl').catch(async () => {
        await this.tfLib!.setBackend('cpu');
      });
      await this.tfLib.ready();

      const mobilenet = await import('@tensorflow-models/mobilenet');
      this.mobileNetModel = (await mobilenet.load({
        version: 2,
        alpha: 0.25,
      })) as unknown as MobileNetModel;
      this.headModel = await this.tfLib.loadLayersModel(
        `indexeddb://${activeMeta.id}`,
      );
      this.activeModelVersion = activeMeta.id;
    }

    this._initialized = true;
  }

  /**
   * Returns true if initialize() has completed and predict() can be called.
   */
  isReady(): boolean {
    return this._initialized;
  }

  /**
   * Classify the color of a marker from the provided image source.
   * Falls back to HSV histogram when no trained model is loaded.
   * @throws ClassifierNotReadyError if initialize() has not been called
   */
  async predict(
    imageSource: HTMLVideoElement | HTMLCanvasElement | Blob,
  ): Promise<ColorPrediction> {
    if (!this._initialized) throw new ClassifierNotReadyError();

    // No trained model — use histogram fallback
    if (!this.headModel || !this.tfLib || !this.mobileNetModel) {
      if (!(imageSource instanceof Blob)) {
        throw new ClassifierNotReadyError();
      }
      return this.histogramService.predict(imageSource);
    }

    const tf = this.tfLib;

    // Convert source to Tensor3D
    let sourceTensor: TF.Tensor3D;
    if (imageSource instanceof Blob) {
      const bitmap = await createImageBitmap(imageSource);
      const canvas = new OffscreenCanvas(CONFIG.IMAGE_SIZE, CONFIG.IMAGE_SIZE);
      const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
      ctx.drawImage(bitmap, 0, 0, CONFIG.IMAGE_SIZE, CONFIG.IMAGE_SIZE);
      const imageData = ctx.getImageData(0, 0, CONFIG.IMAGE_SIZE, CONFIG.IMAGE_SIZE);
      sourceTensor = tf.tidy(() => tf.browser.fromPixels(imageData));
    } else {
      sourceTensor = tf.tidy(() => tf.browser.fromPixels(imageSource));
    }

    // Extract embedding via MobileNet
    const embedding = tf.tidy(
      () => this.mobileNetModel!.infer(sourceTensor, true) as TF.Tensor2D,
    );

    // Run through classification head
    const rawPred = tf.tidy(
      () => this.headModel!.predict(embedding),
    );
    const predTensor = Array.isArray(rawPred) ? rawPred[0] : rawPred;
    const scores = Array.from(await predTensor.data());

    sourceTensor.dispose();
    embedding.dispose();
    predTensor.dispose();

    if (import.meta.env.DEV) {
      console.debug(
        `[ClassifierService] Tensor count after predict: ${tf.memory().numTensors}`,
      );
    }

    // Build label → score map
    const labels = CONFIG.COLOR_VOCABULARY as unknown as string[];
    const allScores: Record<string, number> = {};
    for (let i = 0; i < labels.length; i++) {
      allScores[labels[i]] = scores[i] ?? 0;
    }

    // Find best label
    let bestLabel = labels[0];
    let bestScore = scores[0] ?? 0;
    for (let i = 1; i < labels.length; i++) {
      if ((scores[i] ?? 0) > bestScore) {
        bestScore = scores[i] ?? 0;
        bestLabel = labels[i];
      }
    }

    return {
      predictedLabel: bestLabel,
      confidence: bestScore,
      isLowConfidence: bestScore < this.confidenceThreshold,
      allScores,
      modelVersion: this.activeModelVersion ?? 'unknown',
      classifierType: 'mobilenet',
    };
  }

  /**
   * Release TF.js memory used by the loaded model.
   */
  dispose(): void {
    this.headModel?.dispose();
    this.headModel = null;
    this.mobileNetModel = null;
    this.tfLib = null;
    this.activeModelVersion = null;
    this._initialized = false;
  }
}
