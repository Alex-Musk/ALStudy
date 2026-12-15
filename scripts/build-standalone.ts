import fs from 'fs/promises';
import { existsSync, mkdirSync } from 'fs';
import path from 'path';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import * as esbuild from 'esbuild';

async function buildStandalone() {
  const rootDir = process.cwd();
  const cssInputPath = path.join(rootDir, 'client', 'src', 'index.css');
  const entryTsxPath = path.join(rootDir, 'client', 'src', 'main.tsx');
  const tailwindConfigPath = path.join(rootDir, 'tailwind.config.js');
  const distDir = path.join(rootDir, 'dist');
  const rootIndexPath = path.join(rootDir, 'index.html');
  const distIndexPath = path.join(distDir, 'index.html');

  console.log('[Standalone Build] 1/3 Đang biên dịch Tailwind CSS...');
  const rawCss = await fs.readFile(cssInputPath, 'utf-8');
  const postcssResult = await postcss([
    tailwindcss({ config: tailwindConfigPath }),
    autoprefixer(),
  ]).process(rawCss, { from: cssInputPath });

  const compiledCss = postcssResult.css.replaceAll("../../public/assets/", "./public/assets/").replace(/<\/style>/gi, '<\\/style>');

  console.log('[Standalone Build] 2/3 Đang đóng gói React + Recharts + Firebase SDK (IIFE)...');
  const buildResult = await esbuild.build({
    entryPoints: [entryTsxPath],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    minify: true,
    sourcemap: false,
    jsx: 'automatic',
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    alias: {
      '@': path.join(rootDir, 'client', 'src'),
    },
    loader: {
      '.css': 'empty',
    },
  });

  if (!buildResult.outputFiles || buildResult.outputFiles.length === 0) {
    throw new Error('Không tạo được JS bundle từ esbuild.');
  }

  const compiledJs = buildResult.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');

  console.log('[Standalone Build] 3/3 Đang tạo file index.html độc lập...');
  const template = await fs.readFile(path.join(rootDir, 'client/index.html'), 'utf8');
  const htmlContent = template.replace('href="/public/', 'href="./public/')
    .replace('</head>', () => '<style>' + compiledCss + '</style></head>')
    .replace('<script type="module" src="/client/src/main.tsx"></script>', () => '<script>' + compiledJs + '</script>');

  await fs.cp(path.join(rootDir, 'public'), path.join(distDir, 'public'), {recursive:true});
  if (!existsSync(distDir)) {
    mkdirSync(distDir, { recursive: true });
  }

  await fs.writeFile(rootIndexPath, htmlContent, 'utf-8');
  await fs.writeFile(distIndexPath, htmlContent, 'utf-8');

  const sizeKb = (Buffer.byteLength(htmlContent, 'utf-8') / 1024).toFixed(1);
  console.log(`[Standalone Build] Hoàn tất! File index.html (${sizeKb} KB) sẵn sàng chạy trực tiếp không cần server:`);
  console.log(`  - ${rootIndexPath}`);
  console.log(`  - ${distIndexPath}`);
}

buildStandalone().catch((err) => {
  console.error('[Standalone Build] Lỗi đóng gói:', err);
  process.exit(1);
});

