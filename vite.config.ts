import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { createApp } from './server/src/app';

function uitExpressBackendPlugin(): Plugin {
  return {
    name: 'uit-gpa-express-backend',
    configureServer(viteServer) {
      viteServer.middlewares.use((req, _res, next) => {
        if (req.url === '/' || req.url === '/index.html') req.url = '/client/index.html';
        next();
      });
      const { app, dataService } = createApp();

      // Khởi tạo sẵn file server/data/data.json nếu chưa có
      dataService.getAppData().catch((err) => {
        console.error('[UIT GPA API] Lỗi khởi tạo data.json:', err);
      });

      // Gắn trực tiếp Express API (/api/*) vào Vite server trên cổng 5173
      viteServer.middlewares.use(app);

      // Đồng thời lắng nghe trên cổng 3001 (nếu cổng 3001 đang trống) để hỗ trợ gọi trực tiếp
      const port3001 = Number(process.env.API_PORT) || 3001;
      const httpServer = app.listen(port3001, () => {
        console.log(`[UIT GPA Server] API sẵn sàng tại http://localhost:${port3001}/api/data`);
      });
      httpServer.on('error', () => {
        // Nếu cổng 3001 đã được chạy bởi tiến trình khác thì bỏ qua, vì middleware trên 5173 đã hoạt động
      });

      viteServer.httpServer?.once('close', () => {
        httpServer.close();
      });
    },
  };
}

export default defineConfig({
  root: '.', publicDir: false,
  plugins: [react(), !process.env.VITEST && uitExpressBackendPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './client/src'),
    },
  },
  server: {
    host: 'localhost',
    port: 5173,
    strictPort: false,
    watch: {
      ignored: [
        '**/server/data/**',
        '**/*.tmp.*',
      ],
    },
  },
  build: {
    outDir: 'dist',
    target: 'esnext',
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});

