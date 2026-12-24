import { defineConfig } from 'vite';
import { empreinte } from './empreinte.mjs';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  define: { __EMPREINTE__: JSON.stringify(empreinte()) },
  plugins: [viteSingleFile()],
  build: { chunkSizeWarningLimit: 4000 },
});
