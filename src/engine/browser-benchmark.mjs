import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { withBrowser } from './browser-session.mjs';
import { join, resolve, relative } from 'node:path';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const revision = process.env.ENGINE_BASELINE ?? '40c99f10208d';
const samples = Number(process.argv[2] ?? 5);
const sampleMs = Number(process.argv[3] ?? 3000);
const inputProbes = Number(process.env.ENGINE_INPUT_PROBES ?? 0);
assert(Number.isInteger(samples) && samples > 0 && sampleMs >= 1000);
assert(Number.isInteger(inputProbes) && inputProbes >= 0);
const renderPreview = process.env.ENGINE_RENDER_PREVIEW;
const map = process.env.ENGINE_BENCH_MAP ?? 'jungle';
const gameMode = process.env.ENGINE_BENCH_MODE ?? 'multi';
const aiPolicy = process.env.ENGINE_BENCH_AI_POLICY;
assert(!aiPolicy || gameMode === 'single' && ['D', 'E', 'F'].includes(aiPolicy));
const waitForStorm = process.env.ENGINE_BENCH_WAIT_STORM === '1';
const replay = process.env.ENGINE_BENCH_REPLAY === '1';
const stormDirection = process.env.ENGINE_BENCH_STORM_DIRECTION;
const startAtStorm = process.env.ENGINE_BENCH_START_AT_STORM === '1';
if (startAtStorm) assert(waitForStorm && map === 'wasteland' && gameMode === 'multi' && sampleMs + 1000 < 5000);
if (stormDirection) assert(startAtStorm && ['left', 'right'].includes(stormDirection));
if (replay) assert(map === 'jungle' && sampleMs >= 3000 && sampleMs <= 8500 && renderPreview);
const captures = process.env.ENGINE_BENCH_CAPTURE_DIR;
const profile = process.env.ENGINE_BENCH_GRAPHICS_STATS === '1';
const cold = process.env.ENGINE_BENCH_COLD === '1';
const lifecycle = process.env.ENGINE_BENCH_LIFECYCLE === '1';
const snapshots = process.env.ENGINE_BENCH_SNAPSHOTS === '1';
const composite = process.env.ENGINE_BENCH_COMPOSITE === '1';
if (profile) assert(!cold && !lifecycle && !snapshots && renderPreview === 'webgl2');
if (cold) assert(!lifecycle && !snapshots && renderPreview === 'webgl2');
if (lifecycle) assert(!snapshots && renderPreview === 'webgl2');
if (snapshots) assert(captures && renderPreview, 'Set a capture directory and backend');
const fixedStart = process.env.ENGINE_BENCH_START_TIME === undefined ? null : Number(process.env.ENGINE_BENCH_START_TIME);
assert(fixedStart === null || Number.isSafeInteger(fixedStart));
const denyWebGl = process.env.ENGINE_BENCH_DENY_WEBGL === '1';
const graphicsMode = process.env.ENGINE_BROWSER_GRAPHICS ?? 'disabled';
const warmup = Number(process.env.ENGINE_BENCH_WARMUP_MS ?? 400);
assert(!renderPreview || ['dom', 'webgl2'].includes(renderPreview));
assert(['disabled', 'software', 'headless', 'windowed'].includes(graphicsMode));
assert(['default', 'jungle', 'wasteland', 'graveyard', 'volcano'].includes(map));
assert(Number.isFinite(warmup) && warmup >= 0);
const builtAssets = resolve(process.env.ENGINE_BROWSER_ASSETS ?? 'dist/engine-final/assets');
const baselineAssets = resolve(process.env.ENGINE_BROWSER_BASELINE_ASSETS ?? builtAssets);
const deviceScaleFactor = Number(process.env.ENGINE_BENCH_DPR ?? 1);
assert(deviceScaleFactor > 0 && Number.isFinite(deviceScaleFactor));
async function readStyles(directory) {
  const styles = (await readdir(directory)).filter(name => name.endsWith('.css')).sort();
  assert(styles.length, 'No built styles found in ' + directory);
  return (await Promise.all(styles.map(name => readFile(join(directory, name), 'utf8')))).join('\n');
}
const styles = { before: await readStyles(baselineAssets), after: await readStyles(builtAssets) };

// Read a single Git snapshot once instead of starting one process per import.
function baselineSources() {
  const git = (args, input) => execFileSync('git', args, { input, maxBuffer: 64 * 1024 * 1024 });
  const sha = git(['rev-parse', '--verify', '--end-of-options', revision + '^{commit}']).toString().trim();
  const names = git(['ls-tree', '-r', '--name-only', '-z', sha, '--', 'src']).toString()
    .split('\0').filter(name => /\.[tj]sx?$/.test(name));
  const blobs = git(['cat-file', '--batch'], names.map(name => sha + ':' + name + '\n').join(''));
  let cursor = 0;
  const sources = new Map();
  for (const path of names) {
    const next = blobs.indexOf(10, cursor);
    const [, type, size] = blobs.toString('ascii', cursor, next).split(' ');
    assert.equal(type, 'blob', path);
    cursor = next + 1;
    sources.set(path, blobs.toString('utf8', cursor, cursor + Number(size)));
    cursor += Number(size) + 1;
  }
  return sources;
}
const sources = lifecycle || cold || profile ? null : baselineSources();
const bundles = {};
for (const variant of ['before', 'after']) {
  if ((lifecycle || cold || profile) && variant === 'before') continue;
  const config = {
    fixedStart, startAtStorm, stormDirection, gameMode, map,
    aiPolicy: variant === 'after' ? aiPolicy : aiPolicy ? 'D' : undefined, snapshots, lifecycle, composite, replay, cold,
    renderTest: !!renderPreview, longReplay: sampleMs >= 8000,
    denyWebGl: variant === 'after' && denyWebGl,
    renderPreview: variant === 'after' || aiPolicy ? renderPreview : undefined,
    passThrough: process.env.ENGINE_BENCH_PASS_THROUGH === '1',
  };
  const plugins = [];
  {
    plugins.push({ name: 'arena-probes', setup(builder) {
      builder.onLoad({ filter: /\.tsx?$/ }, async args => {
        const path = relative(process.cwd(), args.path).replaceAll('\\', '/');
        if (!path.startsWith('src/')) return;
        let contents = variant === 'before'
          ? sources.get(path)
          : await readFile(args.path, 'utf8');
        assert(contents !== undefined, path + " is missing in " + revision);
        // Instrument both builds at the same engine boundary and after all child layout effects.
        if (path === 'src/hooks/useGameEngine.ts' && (renderPreview || contents.includes('const events = match.step(keys);'))) {
          assert(contents.includes('const events = match.step(keys);'));
          if (renderPreview || startAtStorm || composite) contents = contents.replace('seed: Math.floor(Math.random() * 2 ** 32)', 'seed: 731');
          if (startAtStorm) {
            assert(contents.includes('return { match, round:'));
            contents = contents.replace('return { match, round:', 'if (window.startAtStorm) window.advanceToStorm(match, EMPTY_INPUT); return { match, round:');
          }
          if (replay) {
            const read = 'const keys = input?.read(deadline)';
            assert(contents.includes(read));
            contents = contents.replace(read, 'const keys = window.replayKeys?.(round.tick, EMPTY_INPUT) ?? input?.read(deadline)');
          }
          if (renderPreview) {
            assert(contents.includes('previous = time;'));
            contents = contents.replace('previous = time;', 'window.maxGap = Math.max(window.maxGap, time - previous); $&');
          }
          if (lifecycle) {
            contents = contents.replace('return { match, round:', 'window.benchmarkMatch = match; return { match, round:')
              .replace('const events = match.step(keys);', 'window.keyTicks?.push(keys); $&');
          }
          const stepTiming = inputProbes ? 'if (window.measureStep) window.stepStart = performance.now(); ' : '';
          contents = contents.replace('const events = match.step(keys);', stepTiming + '$& window.onArenaTick(round.state.players[0].x, round);');
        }
        if (path === 'src/components/game/GameArena.tsx') {
          assert(contents.includes('const displayedRoundNumber'));
          contents = "import { useLayoutEffect as observeCommit } from 'react';\n" +
            contents.replace('const displayedRoundNumber', 'observeCommit(() => window.onArenaCommit(gameState)); $&');
        }
        if (profile && path.endsWith('/webgl/renderer.ts')) {
          assert(contents.includes('target?.bind();') && contents.includes('target?.present();'));
          contents = contents.replace('target?.bind();', 'window.graphicsProbe.begin(gl); $&')
            .replace('target?.present();', '$& window.graphicsProbe.end();');
        }
        if (snapshots) {
          if (path.endsWith('/GameArena.tsx')) contents = contents.replace('useGameMatch({', 'window.fixtureMatch ?? useGameMatch({');
          if (path.endsWith('/WebGLArenaScene.tsx') || path.endsWith('/webgl/renderer.ts')) {
            contents = contents.replaceAll('performance.now()', 'window.presentation');
          }
          if (path.endsWith('/HazardRenderer.tsx')) {
            contents = contents.replace('requestAnimationFrame(draw)', '(window.packetFrame = draw, 0)');
          }
        } else if (composite && path.endsWith('/GameArena.tsx')) {
          contents = contents.replace('const { gameState, togglePause', 'const { gameState: live, togglePause');
          contents = contents.replace('observeCommit(() =>', 'const gameState = { ...live, ...window.compositeEffects(live.now, Math.floor(live.combatVisual.time) % 400) }; observeCommit(() =>');
        }
        return { contents,
          loader: path.endsWith('.tsx') ? 'tsx' : 'ts' };
      });
    } });
  }
  const out = await build({
    entryPoints: ['src/engine/arena-benchmark.jsx'],
    alias: { '@': resolve('src') }, jsx: 'automatic', bundle: true, write: false, minify: true,
    define: { __GRAPHICS_STATS__: JSON.stringify(profile), __BENCHMARK__: JSON.stringify(config), __FIXTURES__: JSON.stringify(snapshots || composite),
      'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false', 'import.meta.env.MODE': '"production"' },
    plugins,
  });
  bundles[variant] = out.outputFiles[0].text;
}

async function runColdChecks() {
  const runs = [];
  for (let i = 0; i < samples; i++) {
    runs.push(await withBrowser({ graphicsMode, deviceScaleFactor }, async ({ cmd, evaluate, browserInfo }) => {
      await cmd('Page.setDocumentContent', {
        frameId: (await cmd('Page.getFrameTree')).frameTree.frame.id,
        html: '<!doctype html><meta charset=utf-8><style>' + styles.after + '</style><main></main>',
      });
      const metrics = await evaluate(bundles.after + '\n;window.coldStartup()');
      await evaluate('window.dispose()');
      return { browser: browserInfo.Browser, ...metrics };
    }));
  }
  console.log(JSON.stringify({ map, gameMode, graphicsMode, deviceScaleFactor, composite, stormDirection, runs }, null, 2));
  for (const run of runs) {
    assert(run.renderer === 'webgl2' && run.visible && run.ticks > 0 && !run.paused, JSON.stringify(run));
  }
}

// Expose the same checks for sequential cases in one isolated foreground browser.
export async function measureInBrowser({ browserInfo, cmd, evaluate, diagnostics }) {
  if (captures) await mkdir(captures, { recursive: true });
  const task = async () => (await cmd('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value;
  const warmupResults = {};
  const values = { before: [], after: [] };
  const input = { before: [], after: [] };
  let pauseCheck;
  let contextLoss;
  let replayReference;
  if (profile) {
    await cmd('Page.setDocumentContent', {
      frameId: (await cmd('Page.getFrameTree')).frameTree.frame.id,
      html: '<!doctype html><meta charset=utf-8><style>' + styles.after + '</style><main></main>',
    });
    await evaluate(bundles.after + '\n;window.prepare(' + warmup + ', ' + waitForStorm + ')');
    const startup = await evaluate('window.graphicsProbe.start()');
    const run = await evaluate('window.measure(' + sampleMs + ')');
    const measurement = await evaluate('window.graphicsProbe.stop()');
    assert(run.renderer === 'webgl2' && !run.paused && !run.hidden && run.active);
    assert(measurement.submissions > 0 && measurement.calls >= measurement.submissions);
    if (startAtStorm) assert.equal(run.stormFrames, run.frames.length);
    await evaluate('window.dispose()');
    const disposed = await evaluate('window.graphicsProbe.snapshot()');
    assert.equal(disposed.bufferBytes + disposed.textureBytes, 0);
    return { browser: browserInfo.Browser, graphicsMode, map, gameMode, composite, deviceScaleFactor,
      sampleMs, run, startup, measurement, disposed };
  }
  if (lifecycle) {
    await cmd('Page.setDocumentContent', {
      frameId: (await cmd('Page.getFrameTree')).frameTree.frame.id,
      html: '<!doctype html><meta charset=utf-8><style>' + styles.after + '</style><main></main>',
    });
    const script = bundles.after;
    const cycles = await evaluate(script + '\n;window.cycles()');

    assert(cycles.every(c => !c.alreadyPaused && c.draws > 0 && c.uploads > 0 && Object.values(c.remaining).every(value => value === 0)));
    assert(cycles.at(-1).fallback);
    const checks = await evaluate('window.lifecycle.run()');
    await evaluate('window.lifecycle.beginScaleChange()');
    const scales = [];
    for (const scale of [1.25, 2, deviceScaleFactor]) {
      await cmd('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: scale, mobile: false });
      scales.push(await evaluate('window.lifecycle.checkScale(' + scale + ')'));
    }
    await evaluate('window.lifecycle.endScaleChange()');
    await evaluate('window.lifecycle.beforeHidden()');
    // Chromium under remote debugging can keep an inactive tab visible. A browser lifecycle
    // transition dispatches a real visibilitychange. Refocus a new tab to restore visibility.
    await cmd('Page.setWebLifecycleState', { state: 'frozen' });
    await new Promise(resolve => setTimeout(resolve, 400));
    await cmd('Page.setWebLifecycleState', { state: 'active' });
    const { targetId } = await cmd('Target.createTarget', { url: 'about:blank', background: false });
    try {
      await cmd('Target.activateTarget', { targetId });
      await new Promise(resolve => setTimeout(resolve, 500));
    } finally {
      await cmd('Page.bringToFront');
      await new Promise(resolve => setTimeout(resolve, 300));
      await cmd('Target.closeTarget', { targetId });
    }
    assert.deepEqual(await evaluate('({ observed: window.hiddenObserved, hidden: document.hidden, paused: window.benchmarkMatch.round.state.isPaused })'),
      { observed: true, hidden: false, paused: true });
    const visibility = await evaluate('window.lifecycle.afterHidden()');
    await evaluate('window.dispose()');
    return { browser: browserInfo.Browser, graphicsMode, cycles, checks, scales, visibility };
  }
  if (snapshots) {
    const series = (prefix, count, interval) => Array.from({ length: count }, (_, i) => prefix + '-' + i * interval);
    const scenes = process.env.ENGINE_BENCH_CLIPS === '1' ? [
      ...Array.from({ length: 5 }, (_, i) => series('default/action' + i, 25, 1)).flat(),
      ...series('default/burst', 21, 20), ...series('wasteland/left', 21, 100),
      ...series('wasteland/right', 21, 100), ...series('volcano/embers', 21, 100),
    ] : ['default', 'jungle/lower', 'jungle/break', 'volcano', 'graveyard',
      'wasteland/right', 'wasteland/left', 'wasteland/right2', 'wasteland/left2',
      'wasteland/rightCross', 'wasteland/leftCross', 'graveyard/pulse',
      ...[200, 480, 1080, 1960].flatMap(ms =>
        ['wasteland/right-', 'wasteland/left-', 'volcano/embers-'].map(label => label + ms)),
      'default/charge', 'default/flight', 'default/effects', 'default/late',
      'default/hazards', 'default/faded', 'default/variants', 'default/overlap', 'default/edge',
      ...['pair', 'idle', 'reverse', 'flash'].flatMap(posture =>
        Array.from({ length: 5 }, (_, i) => 'default/' + posture + i))];
    const results = [];
    let verifiedCopies = 0;
    for (const name of scenes) {
      let reference;
      for (const variant of ['before', 'after']) {
        await cmd('Page.setDocumentContent', {
          frameId: (await cmd('Page.getFrameTree')).frameTree.frame.id,
          html: '<!doctype html><meta charset=utf-8><style>' + styles[variant] + '</style><main></main>',
        });
        const script = bundles[variant];
        const { renderer, verifiedBlits, changedBytes, ...snapshot } = await evaluate(script + '\n;window.snapshot(' + JSON.stringify(name) + ')');
        if (variant === 'before') reference = snapshot;
        else {
          assert.equal(renderer, renderPreview);
          if (renderer === 'webgl2' && process.env.ENGINE_BENCH_PASS_THROUGH === '1') {
            assert(verifiedBlits > 0 && changedBytes === 0, JSON.stringify({ name, verifiedBlits, changedBytes }));
            verifiedCopies += verifiedBlits;
          }
          assert.deepEqual(snapshot, reference);
        }
        const { data } = await cmd('Page.captureScreenshot', { format: 'png', clip: snapshot.clip });
        await writeFile(join(captures, name.replace('/', '-') + '-' + variant + '.png'), Buffer.from(data, 'base64'));
        await evaluate('window.dispose()');
      }
      results.push({ name, ...reference });
    }
    return { browser: browserInfo.Browser, revision, renderPreview, deviceScaleFactor, verifiedCopies, results };
  }
  for (let i = -1; i < samples; i++) for (const variant of i % 2 ? ['after', 'before'] : ['before', 'after']) {
    const progress = i < 0 ? '준비 중' : (i + 1) + '/' + samples;
    const title = '<title>MAT-DIE 전투 화면 측정 ' + progress + ' · ' + map + ' · ' + variant + '</title>';
    await cmd('Page.stopLoading');
    const { frameTree } = await cmd('Page.getFrameTree');
    await cmd('Page.setDocumentContent', {
      frameId: frameTree.frame.id,
      html: '<!doctype html><meta charset=utf-8>' + title + '<style>' + styles[variant] + '</style><main></main>',
    });
    const script = bundles[variant];
    const fresh = 'window.fresh = true;\n' + script;
    assert(await evaluate('window.fresh = false;\n' + script + '\n;typeof window.measure === "function"'),
      variant + ' failed to load. ' + diagnostics().slice(-4000));
    await evaluate('window.prepare(' + (warmup + (i + 1) * 4) + ', ' + waitForStorm + ')');
    const start = await task();
    const run = await evaluate('window.measure(' + sampleMs + ')');
    const cpuMs = (await task() - start) * 1000;
    assert(run.arena && !run.hidden && run.frames.length > 10);
    assert(!run.startupPause && !run.paused, JSON.stringify({ i, variant, paused: run.paused, ticks: run.ticks }));
    if (graphicsMode === 'windowed') assert(run.focused, 'Lost foreground during ' + variant + ' sample ' + i);
    if ((variant === 'after' || aiPolicy) && renderPreview) assert.equal(run.renderer, variant === 'after' && denyWebGl ? 'dom' : renderPreview);
    if (replay) {
      if (sampleMs >= 8000) assert(run.vines > 0, 'First vine was not displayed');
      replayReference ??= run.checkpoints;
      assert.deepEqual(run.checkpoints, replayReference);
      assert(run.checkpoints.length > 0, 'No replay state checked');
    }
    if (stormDirection) assert.deepEqual(run.directions, [stormDirection]);
    if (startAtStorm) assert.equal(run.stormFrames, run.frames.length);
    if (startAtStorm || composite || replay) {
      assert(run.active && (!startAtStorm || run.storm) && run.ticks >= sampleMs * .06 - 2,
        JSON.stringify({ variant, active: run.active, storm: run.storm, winner: run.winner, ticks: run.ticks, elapsed: run.elapsedMs }));
    }
    const sorted = [...run.frames].sort((a,b) => a-b);
    const percentile = q => sorted[Math.ceil(sorted.length*q)-1];
    let streak = 0, maxStreak = 0;
    for (const interval of run.frames) {
      streak = interval > 25 ? streak + 1 : 0;
      maxStreak = Math.max(maxStreak, streak);
    }
    const data = { maxEngineGapMs: run.maxEngineGapMs, intervals: run.frames, focused: run.focused, maxStreak, vines: run.vines, stormFrames: run.stormFrames, directions: run.directions,
      mainThreadMsPerSecond: cpuMs * 1000 / run.elapsedMs, frames: sorted.length, fps: 1000 * sorted.length / sorted.reduce((a,b) => a+b, 0),
      p50: percentile(.50), p95: percentile(.95), p99: percentile(.99), maxMs: sorted.at(-1), renderer: run.renderer, graphics: run.graphics, above25ms: sorted.filter(x => x > 25).length,
      startupPause: run.startupPause, elapsedMs: run.elapsedMs, active: run.active, storm: run.storm, winner: run.winner,
      commits: run.commits, ticks: run.ticks, mainThreadTaskMs: cpuMs, firstMovementMs: run.inputLatency, domMovementMs: run.domMovementMs };
    if (i >= 0) values[variant].push(data);
    else warmupResults[variant] = data;
    if (captures && i === 0) {
      const { data: png } = await cmd('Page.captureScreenshot', { format: 'png' });
      await writeFile(join(captures, variant + '.png'), Buffer.from(png, 'base64'));
    }
    if (inputProbes && i >= 0) {
      await evaluate('window.dispose()');
      await cmd('Page.setDocumentContent', {
        frameId: frameTree.frame.id,
        html: '<!doctype html><meta charset=utf-8>' + title + '<style>' + styles[variant] + '</style><main></main>',
      });
      assert(await evaluate(fresh + '\n;typeof window.measureInput === "function"'));
      const probes = await evaluate('window.measureInput(' + inputProbes + ', ' + i + ')');
      if (graphicsMode === 'windowed') assert(probes.every(sample => sample.focused), 'Lost foreground during input probes');
      input[variant].push(...probes);
    }
    if (variant === 'after' && i === samples - 1) {
      if (renderPreview === 'webgl2' && !denyWebGl) {
        await evaluate('window.dispose()');
        await cmd('Page.setDocumentContent', {
          frameId: frameTree.frame.id,
          html: '<!doctype html><meta charset=utf-8>' + title + '<style>' + styles[variant] + '</style><main></main>',
        });
        assert(await evaluate(fresh + '\n;typeof window.checkContextLoss === "function"'));
        contextLoss = await evaluate('window.checkContextLoss()');
        if (contextLoss.tested) {
          assert.deepEqual(contextLoss, { tested: true, backend: 'dom', sameRound: true, samePosition: true, canvasRemoved: true, continuedInput: true });
        }
      }
      pauseCheck = await evaluate('window.checkPause()');
      assert.deepEqual(pauseCheck, { shortPause: false, longPause: true });
    }
    await evaluate('window.dispose()');
  }
  return {
    baselineAssets, builtAssets, startAtStorm, stormDirection, composite, replay, replayReference,
    baseline: revision, browser: browserInfo.Browser, sampleMs, map, gameMode, aiPolicy, graphicsMode, deviceScaleFactor,
    renderPreview, fixedStart, waitForStorm, denyWebGl, warmupResults, values, input, pauseCheck, contextLoss,
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (cold) await runColdChecks();
  else {
    const result = await withBrowser({ graphicsMode, deviceScaleFactor }, measureInBrowser);
    console.log(JSON.stringify(result, null, snapshots ? undefined : 2));
  }
}
