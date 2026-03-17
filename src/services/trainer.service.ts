// Type-only import — TF.js is lazy-loaded at runtime via dynamic import below
import type * as tf from '@tensorflow/tfjs';
import type { ModelVersionMeta } from '../types';
import { InsufficientSamplesError, TrainingError } from '../types';
import { CONFIG } from '../config';
import { db } from '../db';

export class TrainerService {
  /**
   * Returns the minimum total sample count required to begin training.
   */
  getMinimumSampleRequirement(): number {
    return CONFIG.BOOTSTRAP_MIN_SAMPLES_PER_CLASS * CONFIG.COLOR_VOCABULARY.length;
  }

  /**
   * Returns true if there are enough samples to perform the requested training operation.
   */
  async canTrain(operation: 'bootstrap' | 'retrain'): Promise<boolean> {
    void operation; // retrain uses the same minimum threshold for now
    const count = await db.samples.count();
    return count >= this.getMinimumSampleRequirement();
  }

  /**
   * Train a new classification head from bootstrap samples.
   * Lazy-loads TF.js and MobileNet, extracts embeddings, trains a Dense head,
   * and saves the model to IndexedDB.
   */
  async trainFromBootstrap(onProgress: (p: number) => void): Promise<ModelVersionMeta> {
    // 1. Check minimum samples
    const count = await db.samples.count();
    const min = this.getMinimumSampleRequirement();
    if (count < min) throw new InsufficientSamplesError(min, count);

    // 2. Lazy-load TF.js
    const tf = await import('@tensorflow/tfjs');
    await tf.setBackend('webgl').catch(async () => {
      await tf.setBackend('cpu');
    });
    await tf.ready();

    // 3. Load MobileNet for embedding extraction
    const mobilenet = await import('@tensorflow-models/mobilenet');
    const mobileNetModel = await mobilenet.load({ version: 2, alpha: 0.25 });
    onProgress(0.1);

    // 4. Load all samples and extract embeddings
    const samples = await db.samples.toArray();
    const labels = CONFIG.COLOR_VOCABULARY as unknown as string[];
    const labelIndex: Record<string, number> = Object.fromEntries(labels.map((l, i) => [l, i]));

    const embeddings: number[][] = [];
    const targets: number[] = [];

    for (let i = 0; i < samples.length; i++) {
      const sample = samples[i];
      const imgBitmap = await createImageBitmap(sample.imageBlob);
      const canvas = new OffscreenCanvas(CONFIG.IMAGE_SIZE, CONFIG.IMAGE_SIZE);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new TrainingError('Failed to obtain canvas context during training.');
      ctx.drawImage(imgBitmap, 0, 0, CONFIG.IMAGE_SIZE, CONFIG.IMAGE_SIZE);
      const imageData = ctx.getImageData(0, 0, CONFIG.IMAGE_SIZE, CONFIG.IMAGE_SIZE);

      // fromPixels accepts ImageData directly — avoids Uint8ClampedArray/Uint8Array incompatibility
      const tensor = tf.tidy((): tf.Tensor3D => tf.browser.fromPixels(imageData));

      const embedding = tf.tidy((): tf.Tensor2D =>
        mobileNetModel.infer(tensor, true) as tf.Tensor2D
      );

      const embeddingData = await embedding.data();
      embeddings.push(Array.from(embeddingData));
      targets.push(labelIndex[sample.label] ?? 0);

      tensor.dispose();
      embedding.dispose();
      onProgress(0.1 + 0.5 * (i + 1) / samples.length);
      await tf.nextFrame();
    }

    // 5. Build and train head model
    const numClasses = labels.length;
    const embeddingDim = embeddings[0].length;

    const headModel = tf.sequential({
      layers: [
        tf.layers.dense({ inputShape: [embeddingDim], units: 128, activation: 'relu' }),
        tf.layers.dropout({ rate: 0.2 }),
        tf.layers.dense({ units: numClasses, activation: 'softmax' }),
      ],
    });

    headModel.compile({
      optimizer: tf.train.adam(0.001),
      loss: 'categoricalCrossentropy',
      metrics: ['accuracy'],
    });

    const xs = tf.tensor2d(embeddings);
    const ys = tf.tidy((): tf.Tensor<tf.Rank> =>
      tf.oneHot(tf.tensor1d(targets, 'int32'), numClasses).toFloat()
    );

    onProgress(0.65);

    try {
      await headModel.fit(xs, ys, {
        epochs: 50,
        batchSize: 16,
        callbacks: {
          onEpochEnd: async (epoch: number): Promise<void> => {
            onProgress(0.65 + 0.3 * (epoch + 1) / 50);
            await tf.nextFrame();
          },
        },
      });
    } catch (e) {
      xs.dispose();
      ys.dispose();
      headModel.dispose();
      throw new TrainingError(`Training failed: ${String(e)}`);
    }

    xs.dispose();
    ys.dispose();

    // 6. Save model
    const modelId = `${CONFIG.MODEL_ID_PREFIX}-v1`;
    try {
      await headModel.save(`indexeddb://${modelId}`);
    } catch (e) {
      headModel.dispose();
      throw new TrainingError(`Failed to save model: ${String(e)}`);
    }
    headModel.dispose();

    // 7. Save metadata
    const meta: ModelVersionMeta = {
      id: modelId,
      isActive: true,
      trainedAt: Date.now(),
      sampleCount: samples.length,
      classLabels: labels,
    };
    await db.modelMeta.put(meta);
    onProgress(1.0);
    return meta;
  }
}
