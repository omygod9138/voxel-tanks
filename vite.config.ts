import { defineConfig } from 'vitest/config';

// GitHub Pages serves the site at /<repo>/
export default defineConfig({
  base: '/voxel-tanks/',
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
