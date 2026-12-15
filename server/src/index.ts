import { createApp } from './app';

const PORT = Number(process.env.PORT) || 3001;
const { app, dataService } = createApp();

async function bootstrap() {
  await dataService.getAppData();
  app.listen(PORT, () => {
    console.log(`[UIT GPA Server] Đang chạy tại http://localhost:${PORT}`);
    console.log(`[UIT GPA Server] File lưu trữ: ${dataService.getStorageFilePath()}`);
  });
}

bootstrap().catch((err) => {
  console.error('[UIT GPA Server] Khởi động thất bại:', err);
  process.exit(1);
});
