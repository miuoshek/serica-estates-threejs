import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { satoshiParadise } from './render.js';

export default defineConfig({
  plugins: [satoshiParadise()],
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html'), privacy: resolve(import.meta.dirname, 'privacy/index.html') } },
  },
});
