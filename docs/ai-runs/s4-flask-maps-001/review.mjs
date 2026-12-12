import { readFileSync, writeFileSync } from 'node:fs';
const root = 'docs/ai-runs/s4-flask-maps-001', control = 'docs/ai-runs/s4-flask-control-001';
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const rows = path => readFileSync(path + '/shard-000-of-1/games.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const summary = read(root + '/summary.json'), prior = read(control + '/summary.json');
if (!summary.executionSucceeded || !summary.coverageComplete || summary.completed !== 40) throw new Error('Incomplete evaluation');
for (const key of ['candidateSha256', 'baselineSha256']) if (summary.provenance[key] !== prior.provenance[key]) throw new Error('Provenance mismatch');
const games = rows(root), controls = rows(control).filter(row => row.character === 'scientist' && row.enemy === 'scientist');
const byId = new Map(games.map(row => [row.id, row]));
if (controls.length !== 4 || games.some(row => row.preset !== 'perfect')) throw new Error('Unexpected coverage');
for (const old of controls) {
  const row = byId.get(old.id);
  if (!row || row.effectiveSeed !== old.effectiveSeed) throw new Error('Missing replay condition');
  for (const field of ['winner', 'score', 'seconds', 'finalHealth', 'metrics'])
    if (JSON.stringify(row[field]) !== JSON.stringify(old[field])) throw new Error('Replay divergence: ' + old.id + '/' + field);
}
const report = { games: summary.completed, score: summary.overall.meanScore, score95CI: summary.overall.score95CI,
  wins: summary.overall.wins, draws: summary.overall.draws, exactControlReplays: controls.length,
  maps: summary.maps.map(row => ({ map: row.map, games: row.games, wins: row.wins, draws: row.draws, score: row.meanScore,
    score95CI: row.score95CI, damage: row.effectiveDamage, received: row.receivedDamage })),
  volcano: games.filter(row => row.map === 'volcano').map(row => ({ seed: row.seed, side: row.side,
    winner: row.winner, score: row.score, seconds: row.seconds, finalHealth: row.finalHealth })),
  note: 'Descriptive perfect-only Scientist mirror development panel, no previous candidate comparison for new maps and no adoption/noninferiority claim. Volcano draws are actual simultaneous deaths, retained at half a point.' };
writeFileSync(root + '/review.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ games: report.games, score: report.score, score95CI: report.score95CI,
  exactControlReplays: report.exactControlReplays, maps: report.maps.map(({ map, score, draws }) => ({ map, score, draws })) }, null, 2));
