import fs from 'fs/promises';
import { existsSync, mkdirSync } from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { AppData } from '../../../client/src/types';
import { AppDataSchema } from '../../../client/src/lib/schema';
import { createInitialAppData } from '../../../client/src/lib/defaults';

export interface BackupMeta {
  filename: string;
  createdAt: string;
  sizeBytes: number;
  label?: string;
}

export class JsonStorage {
  private readonly filePath: string;
  private readonly backupDir: string;
  private writeQueue: Promise<void> = Promise.resolve();
  private readonly maxAutoBackups = 25;

  constructor(customFilePath?: string) {
    this.filePath =
      customFilePath || path.resolve(process.cwd(), 'server', 'data', 'data.json');
    this.backupDir = path.join(path.dirname(this.filePath), 'backups');
    this.ensureDirectoriesSync();
  }

  private ensureDirectoriesSync(): void {
    const dir = path.dirname(this.filePath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    if (!existsSync(this.backupDir)) {
      mkdirSync(this.backupDir, { recursive: true });
    }
  }

  public getFilePath(): string {
    return this.filePath;
  }

  /**
   * Đọc dữ liệu từ file data.json.
   * Nếu chưa tồn tại thì tạo mới từ dữ liệu khởi tạo học kỳ 1 UIT.
   * Nếu file bị hỏng thì tự động khôi phục từ bản sao lưu hợp lệ gần nhất.
   */
  public async readData(): Promise<AppData> {
    this.ensureDirectoriesSync();

    if (!existsSync(this.filePath)) {
      const initial = createInitialAppData();
      await this.writeData(initial, { createBackup: false });
      return initial;
    }

    try {
      const raw = await fs.readFile(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      const validated = AppDataSchema.parse(parsed);
      return validated;
    } catch (err) {
      // Thử khôi phục từ bản sao lưu gần nhất nếu file chính bị lỗi
      const recovered = await this.recoverFromLatestBackup();
      if (recovered) {
        return recovered;
      }
      const initial = createInitialAppData();
      await this.writeData(initial, { createBackup: false });
      return initial;
    }
  }

  /**
   * Ghi dữ liệu an toàn:
   * 1. Kiểm tra hợp lệ bằng Zod (không bao giờ ghi đè bằng dữ liệu lỗi).
   * 2. Đưa vào hàng đợi tuần tự (mutex queue) để tránh 2 thao tác ghi đồng thời làm mất dữ liệu.
   * 3. Tạo bản sao lưu nếu cần.
   * 4. Ghi ra file tạm (.tmp) rồi rename nguyên tử sang data.json.
   */
  public async writeData(
    data: unknown,
    options: { createBackup?: boolean; backupLabel?: string } = {}
  ): Promise<AppData> {
    // Kiểm tra bằng Zod trước khi đưa vào hàng đợi ghi
    const validated = AppDataSchema.parse(data);
    const payloadToSave: AppData = {
      ...validated,
      updatedAt: new Date().toISOString(),
    };

    const resultPromise = new Promise<AppData>((resolve, reject) => {
      this.writeQueue = this.writeQueue
        .catch(() => {})
        .then(async () => {
          try {
            this.ensureDirectoriesSync();

            if (options.createBackup && existsSync(this.filePath)) {
              await this.createBackupInternal(options.backupLabel || 'auto');
            }

            const tempFilePath = `${this.filePath}.tmp.${uuidv4()}`;
            const jsonString = JSON.stringify(payloadToSave, null, 2);

            await fs.writeFile(tempFilePath, jsonString, { encoding: 'utf-8', flag: 'w' });
            await fs.rename(tempFilePath, this.filePath);

            resolve(payloadToSave);
          } catch (error) {
            reject(error);
          }
        });
    });

    return resultPromise;
  }

  private async createBackupInternal(label = 'manual'): Promise<BackupMeta> {
    this.ensureDirectoriesSync();
    const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, '');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `backup-${timestamp}-${safeLabel}.json`;
    const targetPath = path.join(this.backupDir, filename);

    await fs.copyFile(this.filePath, targetPath);
    const stat = await fs.stat(targetPath);

    await this.pruneOldBackups();

    return {
      filename,
      createdAt: stat.mtime.toISOString(),
      sizeBytes: stat.size,
      label: safeLabel,
    };
  }

  public async createManualBackup(label = 'manual'): Promise<BackupMeta> {
    if (!existsSync(this.filePath)) {
      await this.readData();
    }
    return this.createBackupInternal(label);
  }

  public async listBackups(): Promise<BackupMeta[]> {
    this.ensureDirectoriesSync();
    const files = await fs.readdir(this.backupDir);
    const jsonFiles = files.filter((f) => f.endsWith('.json') && f.startsWith('backup-'));

    const metas: BackupMeta[] = [];
    for (const filename of jsonFiles) {
      const fullPath = path.join(this.backupDir, filename);
      try {
        const stat = await fs.stat(fullPath);
        metas.push({
          filename,
          createdAt: stat.mtime.toISOString(),
          sizeBytes: stat.size,
        });
      } catch {
        // Bỏ qua nếu file vừa bị xóa
      }
    }

    return metas.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public async restoreBackup(filename: string): Promise<AppData> {
    const safeName = path.basename(filename);
    const fullPath = path.join(this.backupDir, safeName);
    if (!existsSync(fullPath)) {
      throw new Error('Không tìm thấy bản sao lưu yêu cầu.');
    }

    const raw = await fs.readFile(fullPath, 'utf-8');
    const parsed = JSON.parse(raw);
    const validated = AppDataSchema.parse(parsed);

    return this.writeData(validated, { createBackup: true, backupLabel: 'before-restore' });
  }

  private async recoverFromLatestBackup(): Promise<AppData | null> {
    try {
      const backups = await this.listBackups();
      for (const b of backups) {
        try {
          const fullPath = path.join(this.backupDir, b.filename);
          const raw = await fs.readFile(fullPath, 'utf-8');
          const parsed = JSON.parse(raw);
          const validated = AppDataSchema.parse(parsed);
          await this.writeData(validated, { createBackup: false });
          return validated;
        } catch {
          continue;
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  private async pruneOldBackups(): Promise<void> {
    try {
      const backups = await this.listBackups();
      if (backups.length <= this.maxAutoBackups) return;
      const toRemove = backups.slice(this.maxAutoBackups);
      for (const item of toRemove) {
        await fs.unlink(path.join(this.backupDir, item.filename)).catch(() => {});
      }
    } catch {
      // Ignore cleanup errors
    }
  }
}
