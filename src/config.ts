export const CONFIG = {
  CONFIDENCE_THRESHOLD: 0.70,
  BOOTSTRAP_MIN_SAMPLES_PER_CLASS: 1,
  MODEL_ID_PREFIX: 'marker-head',
  MAX_MODEL_VERSIONS: 2,
  IMAGE_JPEG_QUALITY: 0.85,
  IMAGE_SIZE: 224,
  COLOR_VOCABULARY: ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'black', 'white', 'grey'] as const,
} as const;

export type ColorLabel = typeof CONFIG.COLOR_VOCABULARY[number];
