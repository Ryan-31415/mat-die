import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
const policy = process.env.STAGE5_POLICY ?? 'A';
if (!['A', 'S', 'H'].includes(policy)) throw Error('Invalid overlay');
export default defineConfig({ plugins: [{ name: 'independent-policy', enforce: 'pre', load(id) {
  const path = id.split('\\').join('/');
  if (policy === 'S' && path.endsWith('/src/hooks/ai/controller.ts'))
    return readFileSync(resolve('../../../..', 'src/hooks/ai/controller.ts'), 'utf8');
  if (policy === 'H' && ['/src/hooks/ai/controller.ts', '/src/hooks/ai/combat.ts'].some(s => path.endsWith(s)))
    return readFileSync(resolve('../../stage5-b/worktree', 'src/hooks/ai', path.split('/').at(-1)!), 'utf8');
} }, react()], resolve: { alias: { '@': resolve('src') } }, test: { environment: 'jsdom', globals: true,
  setupFiles: ['./src/test/setup.ts'], include: ['src/hooks/ai/actionStart.test.tsx', 'src/hooks/ai/difficulty.test.ts',
    'src/hooks/ai/perception.test.ts'], maxWorkers: 1, minWorkers: 1 } });
