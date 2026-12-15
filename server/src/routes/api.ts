import { Router, Request, Response } from 'express';
import { ZodError } from 'zod';
import { DataService } from '../services/dataService';

export function createApiRouter(dataService: DataService): Router {
  const router = Router();

  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      dataFile: dataService.getStorageFilePath(),
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/data', async (_req: Request, res: Response) => {
    try {
      const data = await dataService.getAppData();
      res.json(data);
    } catch (error) {
      res.status(500).json({
        error: 'Không thể đọc dữ liệu từ server.',
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  router.put('/data', async (req: Request, res: Response) => {
    try {
      const createBackup = Boolean(req.query.backup === 'true');
      const saved = await dataService.saveAppData(req.body, { createBackup });
      res.json(saved);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          error: 'Dữ liệu không hợp lệ theo cấu trúc Zod.',
          issues: error.errors,
        });
        return;
      }
      res.status(500).json({
        error: 'Lỗi khi lưu dữ liệu vào file JSON.',
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  router.post('/data/import', async (req: Request, res: Response) => {
    try {
      const saved = await dataService.importAppData(req.body);
      res.json(saved);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          error: 'File JSON nhập vào không đúng định dạng UIT GPA Manager.',
          issues: error.errors,
        });
        return;
      }
      res.status(400).json({
        error: 'Không thể nhập dữ liệu JSON.',
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  router.get('/data/export', async (_req: Request, res: Response) => {
    try {
      const data = await dataService.getAppData();
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="uit-gpa-data-${new Date().toISOString().slice(0, 10)}.json"`
      );
      res.send(JSON.stringify(data, null, 2));
    } catch (error) {
      res.status(500).json({
        error: 'Không thể xuất file dữ liệu.',
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  router.post('/data/reset', async (_req: Request, res: Response) => {
    try {
      const data = await dataService.resetToDefault();
      res.json(data);
    } catch (error) {
      res.status(500).json({
        error: 'Không thể khôi phục dữ liệu mặc định.',
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  router.get('/backups', async (_req: Request, res: Response) => {
    try {
      const backups = await dataService.listBackups();
      res.json({ backups });
    } catch (error) {
      res.status(500).json({
        error: 'Không thể tải danh sách bản sao lưu.',
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  router.post('/backups', async (req: Request, res: Response) => {
    try {
      const label = typeof req.body?.label === 'string' ? req.body.label : 'manual';
      const meta = await dataService.createBackup(label);
      res.json(meta);
    } catch (error) {
      res.status(500).json({
        error: 'Không thể tạo bản sao lưu thủ công.',
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  router.post('/backups/restore', async (req: Request, res: Response) => {
    try {
      const filename = req.body?.filename;
      if (!filename || typeof filename !== 'string') {
        res.status(400).json({ error: 'Thiếu tên file sao lưu cần khôi phục.' });
        return;
      }
      const restored = await dataService.restoreBackup(filename);
      res.json(restored);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Không thể khôi phục bản sao lưu.',
      });
    }
  });

  return router;
}
