import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { cpus, totalmem } from 'node:os';

const [base, candidate] = process.argv.slice(2).map(p => resolve(p));
const source = join(candidate, 'scripts/replay-comparison/measure.ts');
const out = join(candidate, 'replay-comparison-results.json');
const result = { environment: { node: process.version, cpu: cpus()[0]?.model, logicalCPUs: cpus().length, totalMemory: totalmem() }, runs: [] };
const median = xs => { const s = [...xs].sort((a,b)=>a-b); return (s[Math.floor((s.length-1)/2)] + s[Math.ceil((s.length-1)/2)])/2; };
const p95 = xs => [...xs].sort((a,b)=>a-b)[Math.ceil(xs.length*.95)-1];
try {
  // Balanced order, same runner and independent worker processes.
  for (const [i, variant] of ['base','candidate','candidate','base','candidate','base','base','candidate','base','candidate'].entries()) {
    const root = variant === 'base' ? base : candidate;
    const target = join(root,'src/engine/spectate/replay-comparison.generated.test.ts');
    const path = join(candidate, 'replay-comparison-sample.json');
    copyFileSync(source, target);
    try {
      execFileSync(process.execPath, [join(root,'node_modules/vitest/vitest.mjs'),'run','--config','vitest.engine.config.ts', 'src/engine/spectate/replay-comparison.generated.test.ts','--maxWorkers=1'], {
        cwd:root, stdio:'inherit', timeout:240000,
        env:{...process.env, REPLAY_VARIANT:variant, REPLAY_RESULT:path, REPLAY_STRESS:i<2?'1':'0'}
      });
      result.runs.push({variant, commit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(), ...JSON.parse(readFileSync(path,'utf8'))});
    } finally { unlinkSync(target); }
    writeFileSync(out, JSON.stringify(result,null,2));
  }
  const summary = {};
  for (const variant of ['base','candidate']) {
    const rows = result.runs.filter(r=>r.variant===variant).flatMap(r=>r.samples);
    summary[variant] = {};
    for (const metric of ['linearMs','firstSeekMs','rewindMs']) {
      const values = rows.flatMap(r=>r[metric]);
      summary[variant][metric] = {n:values.length,p50:median(values),p95:p95(values)};
    }
    summary[variant].checkpointCount = Math.max(...rows.map(r=>r.checkpointCount));
    summary[variant].serializedBytes = Math.max(...rows.map(r=>r.serializedBytes));
    summary[variant].stress = result.runs.find(r=>r.variant===variant&&r.stress)?.stress;
  }
  result.summary=summary;
  console.log('REPLAY_COMPARISON '+JSON.stringify(summary));
  if(process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, '## Replay comparison (engine only)\n\n'+
    '| Metric | Base p50 / p95 ms | Candidate p50 / p95 ms |\n|---|---:|---:|\n'+
    ['linearMs','firstSeekMs','rewindMs'].map(k=>'| '+k+' | '+summary.base[k].p50.toFixed(2)+' / '+summary.base[k].p95.toFixed(2)+' | '+summary.candidate[k].p50.toFixed(2)+' / '+summary.candidate[k].p95.toFixed(2)+' |').join('\n')+
    '\n\nCache serialized bytes: '+summary.candidate.serializedBytes+'. Not retained heap. Browser criteria not evaluated.\n');
} finally { writeFileSync(out,JSON.stringify(result,null,2)); }
