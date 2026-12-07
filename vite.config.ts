import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

// GitHub Pages serves the site at /<repo>/
export default defineConfig({
  base: '/voxel-tanks/',
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        models: resolve(import.meta.dirname, 'models.html'),
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
