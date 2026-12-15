import express, { Express } from 'express';
import cors from 'cors';
import { DataService } from './services/dataService';
import { JsonStorage } from './storage/jsonStorage';
import { createApiRouter } from './routes/api';

export function createApp(customDataFilePath?: string): {
  app: Express;
  dataService: DataService;
} {
  const app = express();
  const storage = new JsonStorage(customDataFilePath);
  const dataService = new DataService(storage);

  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  app.use('/api', createApiRouter(dataService));

  return { app, dataService };
}
