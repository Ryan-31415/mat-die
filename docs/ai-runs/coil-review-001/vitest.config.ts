import { defineConfig } from 'vitest/config';
import base from '../../../vitest.config';

export default defineConfig({ ...base, test: { ...base.test,
  include: ['docs/ai-runs/coil-review-001/review.test.tsx'],
} });
