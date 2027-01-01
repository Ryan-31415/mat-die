// Bundled by browser-benchmark.mjs only. No probes are part of the production application.
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { createAISettings } from '../ai/settings';
import GameArena from '../components/game/GameArena';
import { CHARACTERS, PLAYER_SIZE, DEFAULT_SETTINGS } from '../types/game';
const config = __BENCHMARK__;
if (__GRAPHICS_STATS__) window.graphicsProbe = require('./arena-graphics.mjs').observeGraphics();
const { fixture, compositeEffects } = __FIXTURES__ ? require('./arena-scenes.mjs') : {};
window.compositeEffects = compositeEffects;
const cancel = () => {};
const fixedStart = config.fixedStart;
if (fixedStart !== null) Date.now = () => fixedStart;
let seed = 731;
Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const mounted = performance.now();
let firstPaint;
let latestPaint;
let inspectSubmission, inspectTick;
let committedX, lastState, commits = 0, ticks = 0;
const checkpoints = [];
window.onArenaTick = (x, round) => {
  ticks++;
  inspectTick?.(x);
  if (window.replayKeys && ((round.tick === 180) || (round.tick === 480 && config.longReplay))) {
    const state = round.state;
    checkpoints.push([round.tick, state.now, state.combatVisual.roundId, state.roundWinner,
      state.players.map(p => [p.x, p.y, p.health, p.mana]), state.projectiles.map(p => p.id),
      state.vineShields.map(v => [v.id, v.x, v.height, v.hp])]);
  }
};
window.onArenaCommit = state => { commits++; lastState = state; committedX = state.players[0].x; inspectSubmission?.(); };
// Compare the actual color buffers while both belong to this presentation.
// Screenshots in separate browser runs also include the compositor and CSS border.
let verifiedBlits = 0;
let changedBytes = 0;
if (config.snapshots && config.passThrough && config.renderPreview === 'webgl2') {
  const prototype = WebGL2RenderingContext.prototype;
  const blit = prototype.blitFramebuffer;
  prototype.blitFramebuffer = function(...args) {
    const width = this.drawingBufferWidth, height = this.drawingBufferHeight;
    const read = () => {
      const rgba = new Uint8Array(width * height * 4);
      this.readPixels(0, 0, width, height, this.RGBA, this.UNSIGNED_BYTE, rgba);
      return rgba;
    };
    const source = this.getParameter(this.READ_FRAMEBUFFER_BINDING);
    const before = read();
    blit.apply(this, args);
    this.bindFramebuffer(this.READ_FRAMEBUFFER, null);
    const after = read();
    this.bindFramebuffer(this.READ_FRAMEBUFFER, source);
    if (!source || this.getError() !== this.NO_ERROR || !before.some(Boolean)) throw new Error('Invalid post-process readback');
    for (let i = 0; i < before.length; i++) if (before[i] !== after[i]) changedBytes++;
    verifiedBlits++;
  };
}
let deniedRequests = 0;
const denyWebGl = config.denyWebGl;
if (denyWebGl) {
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...options) {
    if (type === 'webgl2') {
      deniedRequests++;
      return null;
    }
    return getContext.call(this, type, ...options);
  };
}
const renderPreview = config.renderPreview;
const preview = renderPreview && { backend: renderPreview,
  passThrough: config.passThrough,
  onPaint: paint => {
    if (paint.backend === 'webgl2') firstPaint ??= performance.now();
    latestPaint = paint;
  },
};
const resources = {};
let draws = 0, uploads = 0;
let glTimings = {};
if (config.cold || config.lifecycle) {
  const proto = WebGL2RenderingContext.prototype;
  for (const [target, names] of [[HTMLCanvasElement.prototype, ['getContext']],
    [proto, ['clientWaitSync', 'getUniformLocation', 'getShaderParameter', 'getProgramParameter', 'checkFramebufferStatus', 'texStorage2D', 'blitFramebuffer', 'texImage2D', 'drawArraysInstanced', 'getExtension', 'getParameter', 'createBuffer', 'createTexture', 'bufferData', 'bufferSubData', 'clear', 'useProgram', 'viewport', 'vertexAttrib2f', 'isContextLost']]]) {
    for (const name of names) {
      const original = target[name];
      target[name] = function(...args) {
        const start = performance.now();
        const result = original.apply(this, args);
        const key = name === 'getContext' ? args[0] : name;
        glTimings[key] = (glTimings[key] || 0) + performance.now() - start;
        return result;
      };
    }
  }
}
if (config.lifecycle) {
  const proto = WebGL2RenderingContext.prototype;
  for (const kind of ['Buffer', 'Texture', 'Framebuffer', 'VertexArray', 'Program', 'Shader']) {
    resources[kind] = 0;
    for (const [action, delta] of [['create', 1], ['delete', -1]]) {
      const name = action + kind;
      const original = proto[name];
      proto[name] = function(...args) {
        const result = original.apply(this, args);
        if (delta > 0 ? result : args[0]) resources[kind] += delta;
        return result;
      };
    }
  }
  for (const name of ['drawArraysInstanced', 'texImage2D']) {
    const original = proto[name];
    proto[name] = function(...args) {
      if (name === 'texImage2D') uploads++; else draws++;
      return original.apply(this, args);
    };
  }
  resources.Sync = 0;
  const fence = proto.fenceSync, releaseSync = proto.deleteSync;
  proto.fenceSync = function(...args) {
    const sync = fence.apply(this, args);
    if (sync) resources.Sync++;
    return sync;
  };
  proto.deleteSync = function(sync) {
    if (sync) resources.Sync--;
    return releaseSync.call(this, sync);
  };
  const intervals = new Set();
  resources.intervals = 0;
  const repeat = window.setInterval.bind(window);
  const clear = window.clearInterval.bind(window);
  window.setInterval = (...args) => {
    const id = repeat(...args);
    intervals.add(id);
    resources.intervals = intervals.size;
    return id;
  };
  window.clearInterval = id => {
    intervals.delete(id);
    resources.intervals = intervals.size;
    clear(id);
  };
  const frames = new Set();
  const request = window.requestAnimationFrame.bind(window);
  const cancelFrame = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => {
    const id = request(t => { frames.delete(id); cb(t); });
    frames.add(id);
    return id;
  };
  window.cancelAnimationFrame = id => { frames.delete(id); cancelFrame(id); };
  window.framesPending = () => frames.size;
  for (const [target, type] of [[window, 'resize'], [window, 'keydown'], [window, 'keyup'], [window, 'blur'],
    [document, 'visibilitychange'], [HTMLCanvasElement.prototype, 'webglcontextlost']]) {
    resources[type] = 0;
    for (const [name, delta] of [['addEventListener', 1], ['removeEventListener', -1]]) {
      const original = target[name];
      target[name] = function(event, ...args) {
        if (type === event) resources[type] += delta;
        return original.call(this, event, ...args);
      };
    }
  }
}
window.startAtStorm = config.startAtStorm && !window.fresh;
window.advanceToStorm = (match, empty) => {
  for (let t = 0; t < 3600; t++) {
    const state = match.round.state;
    if (state.sandstormActive && (!config.stormDirection || state.sandstormDirection === config.stormDirection)) return;
    match.step(empty);
  }
  throw new Error('Requested storm not found');
};
// Replay stable input references between edges, in the same order on both real-time clocks.
window.replayKeys = null;
if (config.replay && !window.fresh) {
  let keys;
  window.replayKeys = (tick, empty) => {
    const cycle = tick % 180;
    const left = cycle < 90;
    if (!keys || cycle === 0 || cycle === 90 || cycle === 15 || cycle === 16 || cycle === 95 || cycle === 96 ||
        tick === 75 || tick === 76 || tick === 80 || tick === 81 || tick === 150 || tick === 151) {
      keys = { ...empty, a: left, d: !left, w: cycle === 15, arrowRight: !left, arrowLeft: left,
        arrowUp: cycle === 95, f: tick === 75, shift: tick === 80, h: tick === 150 };
    }
    return keys;
  };
}
const root = createRoot(document.querySelector('main'));
let interrupted = false;
window.maxGap = 0;
const changes = [];
const onBlur = event => {
  changes.push([event.type, document.hidden, document.hasFocus(), performance.now() - mounted]);
  interrupted = true;
};
window.benchmarkStatus = () => ({
  ticks, maxGap: window.maxGap, elapsed: performance.now() - mounted, paused: lastState?.isPaused,
  hidden: document.hidden, focused: document.hasFocus(), backend: latestPaint?.backend ?? 'original', changes,
});
if (!config.lifecycle) {
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onBlur);
}
window.dispose = () => {
  if (!config.lifecycle) {
    window.removeEventListener('blur', onBlur);
    document.removeEventListener('visibilitychange', onBlur);
  }
  root.unmount();
};
const results = [];
const ai = config.aiPolicy ? {
  ...createAISettings('perfect'),
  opponentForecast: config.aiPolicy === 'E',
  futureTactics: config.aiPolicy === 'F',
} : config.renderTest ? DEFAULT_SETTINGS.ai : undefined;
const arena = (mapId, players = [CHARACTERS.archer, CHARACTERS.mage], options = {}) => <GameArena player1Character={players[0]}
  player2Character={players[1]} settings={{
    maxRounds: options.maxRounds ?? 3, roundTimeLimit: options.roundTimeLimit ?? (config.startAtStorm ? 60 : 30),
    soundEnabled: false, ai,
  }}
  onMatchEnd={config.lifecycle ? progress => results.push(progress) : cancel} onReturnToMenu={cancel}
  gameMode={options.mode ?? config.gameMode} mapId={mapId} renderPreview={preview} />;
if (!(config.snapshots || config.lifecycle)) root.render(arena(config.map));
const send = (key, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {key}));
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const playerElement = () => [...document.querySelectorAll('div.absolute')].find(
  node => node.className === 'absolute' && node.style.width === PLAYER_SIZE + 'px'
     && node.style.height === PLAYER_SIZE + 'px' && node.style.left !== '',
);
const readPosition = () => committedX;
const waitForScene = async () => {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (denyWebGl) {
      if (deniedRequests === 1 && latestPaint?.backend === 'dom' && !document.querySelector('canvas[data-arena-webgl]')) return;
    } else if (renderPreview !== 'webgl2' || latestPaint?.backend === 'webgl2') return;
    await wait(30);
  }
  throw new Error('WebGL2 did not present a frame');
};
window.cycles = async () => {
  const results = [];
const ai = config.aiPolicy ? {
  ...createAISettings('perfect'),
  opponentForecast: config.aiPolicy === 'E',
  futureTactics: config.aiPolicy === 'F',
} : config.renderTest ? DEFAULT_SETTINGS.ai : undefined;
  for (let cycle = 0; cycle < 10; cycle++) {
    latestPaint = undefined;
    const mountAt = performance.now();
    draws = uploads = 0;
    glTimings = {};
    flushSync(() => root.render(arena('jungle')));
    await waitForScene();
    const readyMs = performance.now() - mountAt;
    await wait(150);
    const active = { ...resources };
    const alreadyPaused = lastState.isPaused;
    if (alreadyPaused) throw new Error('Paused during initialization ' + JSON.stringify({ cycle, ticks, readyMs, glTimings, hidden: document.hidden }));
    document.querySelectorAll('button')[1].click();
    for (let i = 0; i < 30 && !lastState.isPaused; i++) await wait(20);
    if (!lastState.isPaused || !document.querySelector('h2')) throw new Error('Missing pause overlay at ' + cycle);
    await wait(70);
    let fallback = false;
    if (cycle === 9) {
      const gl = document.querySelector('[data-arena-webgl]').getContext('webgl2');
      gl.getExtension('WEBGL_lose_context').loseContext();
      await wait(120);
      fallback = latestPaint.backend === 'dom' && !!document.querySelector('h2');
    }
    flushSync(() => root.render(null));
    await wait(40);
    results.push({ active, glTimings, readyMs, alreadyPaused, remaining: { ...resources, frames: window.framesPending() }, draws, uploads, fallback });
  }
  return results;
};
window.snapshot = async name => {
  const { state, ms, tick, mapId } = fixture(name);
  window.fixtureMatch = { gameState: state, matchProgress: { scores: [0, 0] }, togglePause: cancel };
  window.presentation = 0;
  const paint = () => flushSync(() => {
    window.fixtureMatch.gameState = { ...state };
    root.render(arena(mapId, state.players.map(p => p.character)));
  });
  paint();
  await waitForScene();
  window.presentation = ms;
  paint();
  for (const animation of document.getAnimations()) {
    animation.pause();
    animation.currentTime = ms;
  }
  for (const svg of document.querySelectorAll('svg')) {
    svg.pauseAnimations();
    svg.setCurrentTime(ms / 1000);
  }
  for (let i = 0; i < Math.floor(ms * 0.06); i++) window.packetFrame?.();
  await document.fonts.ready;
  const box = document.querySelector('.relative.border-4').getBoundingClientRect();
  const { x, y, width, height } = box;
  const { aiState, ...visual } = state;
  const accessibility = Array.from(document.querySelectorAll('[role="progressbar"][aria-label="전자총 충전"], [aria-label$="로켓"]'))
    .map(node => [node.getAttribute('aria-label'), node.getAttribute('aria-valuenow')]).sort();
  return { verifiedBlits, changedBytes, accessibility, visual, tick, ms, clip: { x, y, width, height, scale: 1 }, renderer: latestPaint?.backend ?? 'dom' };
};
const graphics = () => {
  const gl = document.querySelector('canvas[data-arena-webgl="ready"]')?.getContext('webgl2');
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null;
};
const observePosition = callback => {
  const player = playerElement();
  if (!player || latestPaint?.backend === 'webgl2') return () => {};
  const observer = new MutationObserver(callback);
  observer.observe(player, { attributes: true, attributeFilter: ['style'] });
  return () => observer.disconnect();
};
window.checkContextLoss = async () => {
  await waitForScene();
  await wait(100);
  const gl = document.querySelector('canvas[data-arena-webgl="ready"]')?.getContext('webgl2');
  const extension = gl?.getExtension('WEBGL_lose_context');
  if (!extension) return { tested: false };
  const before = latestPaint;
  extension.loseContext();
  for (let attempt = 0; attempt < 30 && latestPaint?.backend !== 'dom'; attempt++) await wait(20);
  const x = latestPaint?.x;
  const samePosition = x === before.x;
  const key = x > 400 ? 'a' : 'd';
  send(key, true);
  await wait(120);
  send(key, false);
  return { tested: true, backend: latestPaint?.backend, sameRound: before.roundId === latestPaint?.roundId, samePosition,
    canvasRemoved: !document.querySelector('canvas[data-arena-webgl]'), continuedInput: latestPaint?.x !== x };
};
let startupPause = false;
function checkStartup() {
  startupPause = lastState.isPaused;
  if (startupPause) throw new Error('Auto-pause at startup, ticks=' + ticks + ', hidden=' + document.hidden);
}
window.prepare = async (warmupMs, waitForStorm) => {
  await waitForScene();
  await wait(warmupMs);
  checkStartup();
  if (!waitForStorm) return;
  for (let attempt = 0; attempt < 200; attempt++) {
    if ([...document.querySelectorAll('span')].some(node => node.textContent === 'Sandstorm Active')) return;
    await wait(100);
  }
  throw new Error('Sandstorm not observed. hidden=' + document.hidden + ', ticks=' + ticks + ', overlay=' + document.querySelector('h2')?.textContent);
};
window.measure = async ms => {
  const initialCommits = commits, initialTicks = ticks;
  const initialLeft = readPosition();
  if (!Number.isFinite(initialLeft)) throw new Error('Initial position was not available');
  let domMovementMs;
  const inputAt = performance.now();
  const disconnect = observePosition(() => {
    if (domMovementMs === undefined && readPosition() !== initialLeft) domMovementMs = performance.now() - inputAt;
  });
  if (!window.replayKeys) {
    send('d',true); send('ArrowLeft',true);
    setTimeout(() => {
      send('d',false); send('ArrowLeft',false);
      if (!window.startAtStorm && !config.composite) {
        send('f',true); send('Shift',true); send('h',true);
      }
    }, 300);
  }
  return new Promise(resolve => {
    let start, previous, inputLatency;
    const frames = [];
    let vines = 0, stormFrames = 0;
    const directions = new Set();
    const step = at => {
      if (start === undefined) start = at;
      if (previous !== undefined) {
        frames.push(at - previous);
        if (lastState.vineShields?.length) vines++;
        if (lastState.sandstormActive) {
          stormFrames++;
          directions.add(lastState.sandstormDirection);
        }
      }
      if (inputLatency === undefined && readPosition() !== initialLeft) {
        inputLatency = performance.now() - inputAt;
      }
      previous = at;
      if (at - start < ms) requestAnimationFrame(step);
      else {
        disconnect();
        resolve({ frames, checkpoints, maxEngineGapMs: window.maxGap, focused: !interrupted && document.hasFocus(), vines, stormFrames, directions: [...directions], startupPause, paused: lastState.isPaused, elapsedMs: performance.now() - inputAt, active: lastState.isRoundActive && !lastState.isPaused, storm: lastState.sandstormActive,
          winner: lastState.roundWinner, commits: commits - initialCommits, ticks: ticks - initialTicks, inputLatency, domMovementMs, arena: !!document.querySelector('canvas, .min-h-screen'), hidden: document.hidden, renderer: latestPaint?.backend ?? 'dom', graphics: graphics() });
      }
    };
    requestAnimationFrame(step);
  });
};
window.measureInput = async (count, run) => {
  await waitForScene();
  const readyTick = ticks;
  await wait(400);
  checkStartup();
  // A Windows timer can round a 1 ms delay up to almost a full refresh. Only
  // the input test uses a dedicated short-lived clock, never the game thread.
  const url = URL.createObjectURL(new Blob([`
    onmessage = ({ data }) => {
      const end = Math.min(performance.now() + 16, data - performance.timeOrigin);
      while (performance.now() < end) { /* at most one frame, off the main thread */ }
      postMessage(null);
    };
  `], { type: 'text/javascript' }));
  const clock = new Worker(url);
  const deliverAt = deadline => new Promise((resolve, reject) => {
    clock.onmessage = () => resolve();
    clock.onerror = reject;
    clock.postMessage(performance.timeOrigin + deadline);
  });
  try {
    await deliverAt(0);
    return await probeMovement(count, run, deliverAt, readyTick);
  } finally {
    clock.terminate();
    URL.revokeObjectURL(url);
  }
};

async function probeMovement(count, run, deliverAt, readyTick) {
  const samples = [];
  for (let trial = 0; trial < count; trial++) {
    // Vary the phase relative to both fixed ticks and browser frames.
    const phase = (trial * 11 + run * 7) % 16;
    // The DOM scene is ready several ticks before the canvas. Align the
    // input schedule to the live simulation so the AI is at the same age.
    const targetTick = config.renderTest ? 60 + trial * 4 : null;
    if (targetTick === null) await wait(35);
    const origin = await new Promise((resolve, reject) => {
      const align = () => {
        if (lastState.isPaused || document.hidden || !lastState.isRoundActive) return reject(new Error('Interrupted input probe'));
        if (targetTick !== null && ticks < targetTick) requestAnimationFrame(align);
        else resolve(performance.now());
      };
      requestAnimationFrame(align);
    });
    await deliverAt(origin + phase);
    const key = trial % 2 === 0 ? 'd' : 'a';
    const start = readPosition();
    const receivedTick = ticks;
    let submitMs = null, tickMs = null, stepStartMs = null, movementTick = null;
    inspectTick = x => {
      if (tickMs === null && (x - start) * (key === 'd' ? 1 : -1) > 0) {
        tickMs = performance.now() - at;
        stepStartMs = window.stepStart - at;
        movementTick = ticks;
      }
    };
    const moved = () => (readPosition() - start) * (key === 'd' ? 1 : -1) > 0;
    inspectSubmission = () => {
      if (submitMs === null && moved()) submitMs = performance.now() - at;
    };

    window.measureStep = true;
    const at = performance.now();
    send(key, true);
    let frameMs = null, framesWaited = 0;
    for (let frame = 0; frame < 4; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      framesWaited++;
      if (moved()) {
        frameMs = performance.now() - at;
        break;
      }
    }
    inspectTick = undefined;
    window.measureStep = false;
    send(key, false);
    inspectSubmission = undefined;
    if (lastState.isPaused || document.hidden) throw new Error('Interrupted input probe ' + JSON.stringify(window.benchmarkStatus()));
    samples.push({ run, trial, readyTick, targetTick, receivedTick, movementTick, stepStartMs, startupPause, focused: !interrupted && document.hasFocus(), phase, offsetMs: at - origin, framesWaited,
      tickMs, submitMs, domMs: latestPaint?.backend === 'webgl2' ? null : submitMs, frameMs });
  }
  return samples;
}
window.checkPause = async () => {
  const isPaused = () => [...document.querySelectorAll('h2')].some(node => node.textContent === '일시 정지');
  const wait = () => new Promise(resolve => setTimeout(resolve, 100));
  const stall = duration => {
    const end = performance.now() + duration;
    while (performance.now() < end) { /* Simulate a blocked main thread. */ }
  };
  stall(100);
  await wait();
  const shortPause = isPaused();
  stall(300);
  await wait();
  return { shortPause, longPause: isPaused() };
};

if (config.lifecycle) {
  const { lifecycleChecks } = require('./arena-lifecycle.mjs');
  window.lifecycle = lifecycleChecks({
    mount(options) {
      results.length = 0;
      latestPaint = undefined;
      const players = options?.mirror ? [CHARACTERS.archer, CHARACTERS.archer] : undefined;
      flushSync(() => root.render(arena(options?.mapId ?? 'default', players, options)));
    },
    unmount: () => flushSync(() => root.render(null)),
    state: () => lastState, paint: () => latestPaint, result: () => results,
    resources, send, wait, pauseCheck: window.checkPause, passThrough: config.passThrough,
  });
}

if (config.cold) {
  window.coldStartup = async () => {
    await waitForScene();
    await wait(800);
    return {
      renderer: latestPaint?.backend, visible: !document.hidden, graphics: graphics(),
      paused: lastState.isPaused, ticks, commits, firstPaintMs: firstPaint - mounted,
      maxEngineGapMs: window.maxGap, glTimings,
    };
  };
}
