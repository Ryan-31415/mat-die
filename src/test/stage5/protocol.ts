import { z } from 'zod';
export const conditionSchema = z.object({ id: z.string(), pairId: z.string(), panel: z.enum(['development', 'holdout']),
  seed: z.number().int().min(0).max(0xffffffff), character: z.enum(['scientist', 'hacker']),
  enemy: z.enum(['scientist', 'ninja', 'hacker', 'reaper']), map: z.enum(['default', 'wasteland', 'graveyard', 'jungle', 'volcano']),
  side: z.union([z.literal(1), z.literal(2)]), policy: z.enum(['A', 'S', 'H']), opponent: z.literal('A'), preset: z.literal('perfect') });
export type Condition = z.infer<typeof conditionSchema>;
export function score(winner: 1 | 2 | 'draw', side: 1 | 2) { return winner === 'draw' ? .5 : winner === side ? 1 : 0; }
export function validateConditions(conditions: Condition[]) {
  if (conditions.length !== 160 || new Set(conditions.map(c => c.id)).size !== 160) throw Error('Missing/duplicate conditions');
  const pairs = new Map<string, Condition[]>();
  for (const raw of conditions) {
    const c = conditionSchema.parse(raw), pair = pairs.get(c.pairId) ?? []; pair.push(c); pairs.set(c.pairId, pair);
    if (!(c.character === 'scientist' ? ['scientist', 'ninja'] : ['hacker', 'reaper']).includes(c.enemy)) throw Error('Wrong matchup');
    const canonical = [c.panel, c.character, c.enemy, c.map, c.seed, c.side].join('/');
    if (c.pairId !== canonical || c.id !== canonical + '/' + c.policy) throw Error('Noncanonical condition ID');
    if (c.policy !== 'A' && c.policy !== (c.character === 'scientist' ? 'S' : 'H')) throw Error('Combined/wrong policy');
  }
  if (pairs.size !== 80) throw Error('Unpaired conditions');
  for (const pair of pairs.values()) {
    if (pair.length !== 2 || new Set(pair.map(c => c.policy)).size !== 2 || !pair.some(c => c.policy === 'A')) throw Error('Invalid A/candidate pair');
    const [a, b] = pair;
    for (const field of ['seed', 'character', 'enemy', 'map', 'side', 'panel', 'opponent'] as const)
      if (a[field] !== b[field]) throw Error('Pair mismatch: ' + field);
  }
  const seeds = [];
  for (const panel of ['development', 'holdout']) {
    const rows = conditions.filter(c => c.panel === panel), uniqueSeeds = new Set(rows.map(c => c.seed));
    if (rows.length !== 80 || uniqueSeeds.size !== 1) throw Error('Panel imbalance');
    seeds.push([...uniqueSeeds][0]);
  }
  if (seeds[0] === seeds[1]) throw Error('Seed reuse across panels');
}
export interface CompletedRow { id: string; signature: string; status: 'complete'; winner: 1 | 2 | 'draw'; score: number }
export function validateCheckpoint(conditions: Condition[], signature: string, rows: CompletedRow[], workerMs: number, resumes: number) {
  if (!Number.isFinite(workerMs) || !Number.isInteger(resumes) || workerMs > 1200000 || resumes > 1 || workerMs < 0 || resumes < 0) throw Error('Execution budget exceeded');
  const done = new Set<string>();
  for (const row of rows) {
    const condition = conditions.find(c => c.id === row.id);
    if (!condition || row.signature !== signature || row.status !== 'complete' || done.has(row.id)) throw Error('Invalid checkpoint provenance/duplicate');
    if (![1, 2, 'draw'].includes(row.winner) || row.score !== score(row.winner, condition.side)) throw Error('Wrong side score');
    done.add(row.id);
  }
  return conditions.filter(c => !done.has(c.id));
}
export function requirePanelApproval(cpuPassed: boolean, explicitStage5Exception: boolean, panelApproved: boolean) {
  if (!panelApproved || (!cpuPassed && !explicitStage5Exception)) throw Error('Stage 5 needs explicit panel approval and its own CPU gate/exception');
}
