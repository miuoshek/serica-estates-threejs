import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { satoshiParadise, languages } from './render.js';

const root = import.meta.dirname;
const input = { main: resolve(root, 'index.html'), privacy: resolve(root, 'privacy/index.html') };
for (const code of languages()) input[code] = resolve(root, code, 'index.html');

export default defineConfig({
  plugins: [satoshiParadise()],
  build: { outDir: 'dist', assetsInlineLimit: 0, rollupOptions: { input } },
});
