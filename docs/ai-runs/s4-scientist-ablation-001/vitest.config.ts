import { defineConfig } from 'vitest/config';
import base from '../../../vitest.config';
export default defineConfig({ ...base, test: { ...base.test, include: ['docs/ai-runs/s4-scientist-ablation-001/ablation.test.tsx'], testTimeout: 120000 } });
