import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { pagesSite } from './pages-site.mjs';

export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'pages' ? [pagesSite()] : [])],
  // Pages のビルドだけをサブディレクトリ配信に合わせる。
  base: mode === 'pages' ? '/nonconformance-full-app/' : '/',
  define: { __PAGES_DEMO__: JSON.stringify(mode === 'pages') },
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:3001' } },
}));
