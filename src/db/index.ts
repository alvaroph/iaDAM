import Dexie, { type Table } from 'dexie';
import type { TrainingSample, ModelVersionMeta, BootstrapSessionState } from '../types';

export class AppDB extends Dexie {
  samples!: Table<TrainingSample>;
  modelMeta!: Table<ModelVersionMeta>;
  bootstrap!: Table<BootstrapSessionState>;

  constructor() {
    super('MarkerClassifierDB');
    this.version(1).stores({
      samples: '++id, label, capturedAt, phase',
      modelMeta: 'id, isActive, trainedAt',
      bootstrap: 'id',
    });
  }
}

export const db = new AppDB();
