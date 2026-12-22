// Browser-only integration checks. The engine is the live fixed-tick match, with fixture
// health and time limits to reach round boundaries without repeated minute-long fights.
export function lifecycleChecks({ mount, unmount, state, paint, send, wait, resources, result, pauseCheck, passThrough }) {
  const assert = (value, message) => { if (!value) throw new Error(message); };
  const canvas = () => document.querySelector('[data-arena-webgl]');
  const match = () => window.benchmarkMatch;
  const until = async (condition, message, attempts = 180) => {
    for (let i = 0; i < attempts; i++) {
      if (condition()) return;
      await wait(20);
    }
    throw new Error(message + ' (tick ' + match()?.round.tick + ', backend ' + paint()?.backend + ')');
  };
  const ready = () => until(() => paint()?.backend === 'webgl2' && canvas()?.dataset.arenaWebgl === 'ready',
    'WebGL2 was not ready');
  const fallback = () => until(() => paint()?.backend === 'dom' && !canvas(), 'DOM did not take over');
  const pause = async expected => {
    document.querySelectorAll('button')[1].click();
    await until(() => state().isPaused === expected, 'Pause toggle failed');
  };
  const clean = async () => {
    unmount();
    await wait(60);
    const remaining = { ...resources, frames: window.framesPending() };
    assert(Object.values(remaining).every(v => v === 0), 'Resources retained ' + JSON.stringify(remaining));
  };
  const checkInput = async () => {
    const previous = state().players.map(p => p.x);
    window.keyTicks = [];
    for (const down of [true, false]) {
      for (const key of ['d', 'ArrowLeft']) send(key, down);
    }
    await until(() => window.keyTicks.length >= 3, 'No ticks after tap');
    const [p1, p2] = state().players;
    assert(p1.x > previous[0] && p2.x < previous[1], 'A short simultaneous tap did not move both players');
    const presses = window.keyTicks.filter(keys => keys.d || keys.arrowLeft);
    window.keyTicks = null;
    assert(presses.length === 1 && presses[0].d && presses[0].arrowLeft, 'Key sampled more than once or split');
    assert(resources.keydown === 1 && resources.keyup === 1, 'Duplicate key listeners');
  };

  async function delayedStartup() {
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function() {
      await gate;
      return decode.call(this);
    };
    try {
      mount({ mapId: 'volcano' });
      await until(() => match().round.tick >= 2, 'Match stalled during decoding');
      assert(canvas()?.dataset.arenaWebgl === 'loading' && document.querySelector('[data-weapon]'), 'No DOM while decoding');
      await checkInput();
      await pause(true);
      const paused = state();
      const owner = match();
      // Lava continues while paused. Its CSS time should survive both the
      // delayed promotion to WebGL and a later fallback to the DOM.
      const lavaTime = () => document.querySelector('[data-arena-motion="ambient"]')
        ?.getAnimations({ subtree: true }).find(animation => animation.animationName === 'pulse')?.currentTime;
      await wait(300);
      const before = lavaTime();
      assert(before >= 250, 'Lava did not advance while the canvas was preparing');
      const releasedAt = performance.now();
      release();
      await ready();
      assert(owner === match() && paused === state() && paint().x === paused.players[0].x,
        'Renderer transition changed paused match');
      await pause(false);
      await checkInput();
      await pause(true);
      await lose('paused');
      const after = lavaTime();
      const elapsed = performance.now() - releasedAt;
      assert(after > elapsed + before / 2, 'Lava restarted on renderer handoff: ' + JSON.stringify({ before, elapsed, after }));
      await clean();
      return { before, elapsed, after };
    } finally {
      release();
      HTMLImageElement.prototype.decode = decode;
    }
  }

  async function failures() {
    const proto = WebGL2RenderingContext.prototype;
    const injected = [
      [HTMLCanvasElement.prototype, 'getContext', 'denied'],
      [HTMLImageElement.prototype, 'decode', 'decode'],
      [proto, 'createBuffer', 'buffer'],
      [proto, 'createTexture', 'texture'],
      [proto, 'fenceSync', 'fence'],
      [proto, 'clientWaitSync', 'wait'],
      [proto, 'getProgramParameter', 'link'],
    ];
    const results = [];
    for (const [target, method, label] of injected) {
      const original = target[method];
      let failed = 0;
      target[method] = function(...args) {
        if ((label === 'denied' && args[0] !== 'webgl2') || (label === 'link' && args[1] !== this.LINK_STATUS)) {
          return original.apply(this, args);
        }
        failed++;
        if (label === 'decode') return Promise.reject(new Error('Expected test decode failure'));
        if (label === 'wait') return this.WAIT_FAILED;
        return null;
      };
      try {
        mount();
        const owner = match();
        await fallback();
        assert(failed && owner === match(), 'Failed to exercise ' + label);
        await checkInput();
        assert(!state().isPaused && !canvas(), 'Fallback did not stay active');
        await clean();
        results.push(label);
      } finally {
        target[method] = original;
      }
    }
    if (passThrough) {
      const status = proto.checkFramebufferStatus;
      let attempts = 0;
      proto.checkFramebufferStatus = function() {
        attempts++;
        return this.FRAMEBUFFER_UNSUPPORTED;
      };
      try {
        mount();
        await ready();
        await checkInput();
        assert(attempts === 1 && resources.Framebuffer === 0 && paint().backend === 'webgl2',
          'An optional framebuffer failure disabled direct rendering or leaked the target');
        await clean();
        results.push('optional framebuffer');
      } finally {
        proto.checkFramebufferStatus = status;
      }
    }
    return results;
  }

  async function lose(phase) {
    const owner = match();
    const progress = owner.progress;
    const round = state().combatVisual.roundId;
    const before = state();
    const surface = canvas();
    const ext = surface.getContext('webgl2').getExtension('WEBGL_lose_context');
    assert(ext, 'No loss extension');
    ext.loseContext();
    await fallback();
    assert(owner === match() && progress === match().progress && round === state().combatVisual.roundId,
      'Context loss replaced match or progress');
    assert(state().isPaused === before.isPaused, 'Pause changed during context loss');
    if (phase === 'moving') {
      await until(() => state().players[0].x > before.players[0].x, 'Held key lost during fallback');
      send('d', false);
    } else {
      assert(state() === before && state().aiState.learning === before.aiState.learning,
        'Frozen match or AI session changed on loss');
    }
    ext.restoreContext();
    await wait(160);
    assert(!canvas() && paint().backend === 'dom', 'Renderer returned in the same match');
    assert(resources.keydown === 1 && resources.keyup === 1, 'Keyboard remounted on loss');
  }

  function impact(age) {
    const live = match().round.state;
    live.explosionEffects.push({
      id: 'handoff-impact', type: 'fireball', x: 130, y: 200, radius: 60, duration: 400,
      createdAt: live.now - age,
    });
  }

  async function transitions() {
    mount();
    await ready();
    await checkInput();
    const x = state().players[0].x;
    send('d', true);
    await until(() => state().players[0].x > x, 'No movement before loss');
    await lose('moving');
    await clean();

    mount({ mode: 'single', mapId: 'jungle' });
    await ready();
    impact(120);
    const live = match().round.state;
    live.vineShields.push({ id: 'handoff-vine', x: 350, y: 0, width: 48, height: 250,
      createdAt: live.now, duration: 6000, hp: 4 });
    await pause(true);
    await wait(360);
    await lose('paused');
    const flash = document.querySelector('.explosion-flash');
    assert(flash?.style.animationDelay === '-120ms' && flash.style.animationPlayState === 'paused',
      'Paused impact did not hold its phase');
    const vine = document.querySelector('.jungle-vine')?.getAnimations().find(a => a.animationName === 'vineLower');
    assert(vine?.currentTime > 320, 'Vine restarted after context loss');
    await pause(false);
    await until(() => !state().isPaused, 'No resume after loss');
    await clean();

    mount();
    await ready();
    impact(0);
    match().round.state.players[1].health = 0;
    await until(() => state().roundWinner === 1, 'Round did not end');
    const won = performance.now();
    assert(state().explosionEffects.some(e => e.id === 'handoff-impact'), 'Winning tick has no impact');
    await wait(530);
    await lose('winner');
    assert(!document.querySelector('.explosion-flash'), 'Finished impact replayed after loss');
    assert(match().progress.scores.join() === '1,0', 'Wrong score after loss');
    await until(() => state().combatVisual.roundId === 2, 'Next round did not start');
    const roundDelay = performance.now() - won;
    assert(!canvas() && paint().backend === 'dom' && match().progress.scores.join() === '1,0',
      'Round change reset the fallback or score');
    await checkInput();
    match().round.state.players[1].health = 0;
    await until(() => state().roundWinner === 1, 'Second round did not end');
    const finished = performance.now();
    await until(() => result().length > 0, 'No match result');
    const finalDelay = performance.now() - finished;
    assert(result().length === 1 && result()[0].scores.join() === '2,0', 'Duplicate or incorrect match result');
    await clean();

    // Round timeout compares remaining health ratios. A mirror match starts level.
    mount({ maxRounds: 1, roundTimeLimit: 1, mirror: true });
    await ready();
    assert(match().progress.scores.join() === '0,0', 'New match retained a score');
    await until(() => state().roundWinner === 'draw' && match().progress.isOvertime, 'No draw before overtime');
    await until(() => state().isOvertime, 'No overtime');
    const overtime = state().roundTimeRemaining;
    assert(overtime > 29 && overtime <= 30 && canvas(), 'Overtime length or renderer changed');
    match().round.state.players[0].health = 0;
    await until(() => result().length === 1, 'No result after overtime');
    assert(result()[0].matchWinner === 2, 'Wrong overtime result');
    await clean();
    return { loss: ['moving', 'paused', 'winner'], roundDelay, finalDelay, overtime, retry: true, animationHandoff: true };
  }

  async function beforeHidden() {
    mount();
    await ready();
    await checkInput();
    send('d', true);
    await wait(50);
    window.hiddenObserved = false;
    const observe = () => {
      if (document.hidden) {
        window.hiddenObserved = true;
        document.removeEventListener('visibilitychange', observe);
      }
    };
    document.addEventListener('visibilitychange', observe);
  }
  async function afterHidden() {
    await until(() => window.hiddenObserved && state().isPaused && !document.hidden, 'Tab switch did not pause');
    const x = state().players[0].x;
    await pause(false);
    await wait(120);
    assert(state().players[0].x === x, 'Held key survived auto-pause');
    const pauses = await pauseCheck();
    assert(!pauses.shortPause && pauses.longPause, '100/300 ms stall behavior changed on WebGL2');
    await pause(false);
    await checkInput();
    await clean();
    return { hidden: true, ...pauses };
  }

  async function resize() {
    mount();
    await ready();
    await pause(true);
    const surface = canvas();
    const original = surface.parentElement.style.width;
    surface.parentElement.style.width = '728px';
    await until(() => surface.width === Math.round(720 * devicePixelRatio), 'Paused viewport did not resize');
    surface.parentElement.style.width = original;
    await until(() => surface.width === Math.round(792 * devicePixelRatio), 'Viewport did not recover');
    assert(document.querySelectorAll('[data-arena-webgl]').length === 1 && state().isPaused, 'Duplicate scene after resize');
    await clean();
    return true;
  }

  return {
    beforeHidden, afterHidden,
    async beginScaleChange() {
      mount();
      await ready();
      await pause(true);
    },
    async checkScale(scale) {
      await until(() => devicePixelRatio === scale && canvas()?.width === Math.round(792 * scale) &&
        canvas()?.height === Math.round(492 * scale), 'Paused DPR mismatch at ' + scale, 60);
      assert(state().isPaused && document.querySelectorAll('[data-arena-webgl]').length === 1, 'Scale reset the match');
      return [scale, canvas().width, canvas().height];
    },
    endScaleChange: clean,
    async run() {
      const motion = await delayedStartup();
      return { motion, bufferedInput: true, failures: await failures(), transitions: await transitions(), resized: await resize() };
    },
  };
}
