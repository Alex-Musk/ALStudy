import { AppData } from '../../../client/src/types';
import { createInitialAppData } from '../../../client/src/lib/defaults';
import { BackupMeta, JsonStorage } from '../storage/jsonStorage';

export class DataService {
  private readonly storage: JsonStorage;

  constructor(storage?: JsonStorage) {
    this.storage = storage ?? new JsonStorage();
  }

  public async getAppData(): Promise<AppData> {
    return this.storage.readData();
  }

  public async saveAppData(
    payload: unknown,
    options: { createBackup?: boolean; backupLabel?: string } = {}
  ): Promise<AppData> {
    return this.storage.writeData(payload, options);
  }

  public async importAppData(payload: unknown): Promise<AppData> {
    return this.storage.writeData(payload, {
      createBackup: true,
      backupLabel: 'before-import',
    });
  }

  public async resetToDefault(): Promise<AppData> {
    const initial = createInitialAppData();
    return this.storage.writeData(initial, {
      createBackup: true,
      backupLabel: 'before-reset',
    });
  }

  public async createBackup(label = 'manual'): Promise<BackupMeta> {
    return this.storage.createManualBackup(label);
  }

  public async listBackups(): Promise<BackupMeta[]> {
    return this.storage.listBackups();
  }

  public async restoreBackup(filename: string): Promise<AppData> {
    return this.storage.restoreBackup(filename);
  }

  public getStorageFilePath(): string {
    return this.storage.getFilePath();
  }
}
