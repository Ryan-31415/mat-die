import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';
import { resolve } from 'node:path';
export default defineConfig({ plugins: [react()], resolve: { alias: { '@': resolve('src') } }, test: {
  environment: 'jsdom', globals: true, setupFiles: ['./src/test/setup.ts'],
  include: ['src/test/stage5-c01/integration.test.tsx'], maxWorkers: 1, minWorkers: 1, testTimeout: 30000,
} });
