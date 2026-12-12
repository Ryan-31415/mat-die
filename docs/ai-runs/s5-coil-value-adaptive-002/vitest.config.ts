import { defineConfig } from 'vitest/config';
import base from '../../../vitest.config';
export default defineConfig({ ...base, test: { ...base.test, include: ['docs/ai-runs/s5-coil-value-adaptive-002/value.test.tsx'] } });
