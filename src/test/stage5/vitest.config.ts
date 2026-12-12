import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';
import { resolve } from 'node:path';
export default defineConfig({ plugins: [react()], resolve: { alias: { '@': resolve('src') } },
  test: { environment: 'jsdom', globals: true, setupFiles: ['./src/test/setup.ts'],
    include: ['src/test/stage5/preflight.test.tsx'], testTimeout: 30000, maxWorkers: 1, minWorkers: 1 } });
