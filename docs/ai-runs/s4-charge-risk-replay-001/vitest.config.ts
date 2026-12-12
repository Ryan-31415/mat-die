import { defineConfig } from 'vitest/config';
import base from '../../../vitest.config';
export default defineConfig({ ...base, test: { ...base.test, include: ['docs/ai-runs/s4-charge-risk-replay-001/divergence.test.tsx'] } });
