import type { ColorPrediction } from '../types';
import { NoReferenceSamplesError } from '../types';
import { CONFIG } from '../config';
import { StorageService } from './storage.service';

const BINS = 16;

/**
 * Convert a single RGB pixel to HSV values (all in [0, 1] range).
 */
function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  const s = max === 0 ? 0 : delta / max;
  const v = max;

  if (delta !== 0) {
    if (max === rn) {
      h = ((gn - bn) / delta) % 6;
    } else if (max === gn) {
      h = (bn - rn) / delta + 2;
    } else {
      h = (rn - gn) / delta + 4;
    }
    h = h / 6;
    if (h < 0) h += 1;
  }

  return [h, s, v];
}

/**
 * Compute a 32-element histogram (16 H-bins + 16 S-bins) from ImageData, L2-normalized.
 */
function computeHistogram(imageData: ImageData): Float32Array {
  const hBins = new Float32Array(BINS);
  const sBins = new Float32Array(BINS);
  const data = imageData.data;
  const pixelCount = imageData.width * imageData.height;

  for (let i = 0; i < pixelCount; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];

    const [h, s] = rgbToHsv(r, g, b);

    const hBin = Math.min(Math.floor(h * BINS), BINS - 1);
    const sBin = Math.min(Math.floor(s * BINS), BINS - 1);

    hBins[hBin] += 1;
    sBins[sBin] += 1;
  }

  // Concatenate and L2-normalize
  const combined = new Float32Array(BINS * 2);
  for (let i = 0; i < BINS; i++) {
    combined[i] = hBins[i] / pixelCount;
    combined[BINS + i] = sBins[i] / pixelCount;
  }

  let norm = 0;
  for (let i = 0; i < combined.length; i++) {
    norm += combined[i] * combined[i];
  }
  norm = Math.sqrt(norm);

  if (norm > 0) {
    for (let i = 0; i < combined.length; i++) {
      combined[i] /= norm;
    }
  }

  return combined;
}

/**
 * Decode a Blob to ImageData via OffscreenCanvas.
 */
async function blobToImageData(blob: Blob): Promise<ImageData> {
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(CONFIG.IMAGE_SIZE, CONFIG.IMAGE_SIZE);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get 2D context');
  ctx.drawImage(bitmap, 0, 0, CONFIG.IMAGE_SIZE, CONFIG.IMAGE_SIZE);
  return ctx.getImageData(0, 0, CONFIG.IMAGE_SIZE, CONFIG.IMAGE_SIZE);
}

/**
 * Cosine similarity between two equal-length vectors.
 */
function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export class HistogramService {
  private storageService: StorageService;

  constructor() {
    this.storageService = new StorageService();
  }

  /**
   * Returns true if at least one sample exists in storage.
   */
  async canPredict(): Promise<boolean> {
    const count = await this.storageService.getTotalSampleCount();
    return count > 0;
  }

  /**
   * Predict the color of the given image blob using histogram cosine similarity
   * against per-label reference histograms built from stored samples.
   */
  async predict(imageBlob: Blob): Promise<ColorPrediction> {
    const samples = await this.storageService.getSamples();
    if (samples.length === 0) {
      throw new NoReferenceSamplesError('No reference samples available for histogram prediction.');
    }

    // Build per-label average histograms
    const labelHistograms: Record<string, Float32Array[]> = {};
    for (const sample of samples) {
      if (!labelHistograms[sample.label]) {
        labelHistograms[sample.label] = [];
      }
      const imageData = await blobToImageData(sample.imageBlob);
      labelHistograms[sample.label].push(computeHistogram(imageData));
    }

    // Average each label's histograms into one reference vector
    const labelRefs: Record<string, Float32Array> = {};
    for (const label of Object.keys(labelHistograms)) {
      const hists = labelHistograms[label];
      const avg = new Float32Array(BINS * 2);
      for (const hist of hists) {
        for (let i = 0; i < hist.length; i++) {
          avg[i] += hist[i];
        }
      }
      for (let i = 0; i < avg.length; i++) {
        avg[i] /= hists.length;
      }
      labelRefs[label] = avg;
    }

    // Compute query histogram
    const queryImageData = await blobToImageData(imageBlob);
    const queryHistogram = computeHistogram(queryImageData);

    // Compute cosine similarity against each label reference
    const allScores: Record<string, number> = {};
    let bestLabel = '';
    let bestScore = -Infinity;

    for (const label of Object.keys(labelRefs)) {
      const score = cosineSimilarity(queryHistogram, labelRefs[label]);
      allScores[label] = score;
      if (score > bestScore) {
        bestScore = score;
        bestLabel = label;
      }
    }

    // Normalize scores to [0, 1] via softmax-like scaling
    const minScore = Math.min(...Object.values(allScores));
    const maxScore = Math.max(...Object.values(allScores));
    const range = maxScore - minScore;
    const normalizedScores: Record<string, number> = {};
    for (const label of Object.keys(allScores)) {
      normalizedScores[label] = range === 0 ? 1 / Object.keys(allScores).length : (allScores[label] - minScore) / range;
    }

    const confidence = normalizedScores[bestLabel] ?? 0;

    return {
      predictedLabel: bestLabel,
      confidence,
      isLowConfidence: confidence < CONFIG.CONFIDENCE_THRESHOLD,
      allScores: normalizedScores,
      modelVersion: 'histogram-v1',
      classifierType: 'histogram',
    };
  }
}
