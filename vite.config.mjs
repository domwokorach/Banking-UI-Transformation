// Vite configuration. Sources live in src/ (three HTML entry pages), static runtime files in public/.
// `vite` = development server, `vite build` = production bundle (dist/), `vite preview` = serve dist/.
// Ports are overridable with the DEV_PORT / PREVIEW_PORT environment variables (see .env.example).
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, 'src');

export default defineConfig(({ command }) => ({
  root,
  base: './', // relative URLs so dist/ works from any sub-path or static host
  publicDir: resolve(import.meta.dirname, 'public'), // sprite, images and JSON that JS fetches by URL
  server: { port: Number(process.env.DEV_PORT) || 5173, strictPort: true },
  preview: { port: Number(process.env.PREVIEW_PORT) || 4173, strictPort: true },
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    sourcemap: command === 'serve',
    rollupOptions: {
      input: {
        index: resolve(root, 'index.html'),
        dashboard: resolve(root, 'dashboard.html'),
        statement: resolve(root, 'statement.html'),
        engineering: resolve(root, 'engineering-demo.html'),
      },
    },
  },
}));
