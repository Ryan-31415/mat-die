// CSS animations run on presentation time, even when gameplay is paused. Only keep
// clocks for effects still present in the most recently submitted frame.
export type ArenaPlayback = ReadonlyMap<string, number>;

export const motionKey = {
  actor: (id: string) => 'actor/' + id,
  projectile: (id: string) => 'projectile/' + id,
  zone: (id: string) => 'zone/' + id,
  impact: (id: string) => 'impact/' + id,
  soul: (id: string) => 'soul/' + id,
  warning: (id: string) => 'warning/' + id,
  vine: (id: string, destroyedAt?: number) => (destroyedAt === undefined ? 'vine/' : 'break/') + id,
};

// Only visit CSS animations at a renderer handoff. Web Animations reports the
// elapsed presentation time including the original animation delay.
export function visitArenaMotion(container: Element | null | undefined, visit: (key: string, animation: Animation) => void) {
  if (!container?.getAnimations || typeof KeyframeEffect === 'undefined') return;
  for (const animation of container.getAnimations({ subtree: true })) {
    if (!('animationName' in animation) || !(animation.effect instanceof KeyframeEffect)) continue;
    const key = animation.effect.target?.closest('[data-arena-motion]')?.getAttribute('data-arena-motion');
    if (key) visit(key, animation);
  }
}

export function readArenaMotion(container: Element | null | undefined, elapsedMs: number): ArenaPlayback {
  const ages = new Map<string, number>();
  if (elapsedMs > 0) visitArenaMotion(container, (key, animation) => {
    const age = animation.currentTime;
    if (typeof age === 'number' && age > 0 && !ages.has(key)) ages.set(key, Math.min(age, elapsedMs));
  });
  return ages;
}

export function createPlaybackClock(initial?: ArenaPlayback) {
  const entries = new Map<string, { start: number; seen: number }>();
  let round: number | undefined;
  let frame = 0;
  let time = 0;
  let sampled = false;
  return {
    begin(presentationMs: number, roundId: number, timeline = false) {
      sampled = timeline;
      if (round !== roundId) entries.clear();
      round = roundId;
      time = presentationMs;
      frame++;
    },
    elapsed(key: string, ageMs = time) {
      if (sampled) return Math.max(0, ageMs);
      const entry = entries.get(key);
      if (!entry) {
        const age = initial?.get(key) ?? 0;
        entries.set(key, { start: time - age, seen: frame });
        return age;
      }
      entry.seen = frame;
      return time - entry.start;
    },
    end() {
      initial = undefined;
      for (const [key, entry] of entries) {
        if (entry.seen !== frame) entries.delete(key);
      }
    },
    snapshot(impacts: ReadonlyMap<string, number>): ArenaPlayback {
      const ages = new Map<string, number>([['ambient', time]]);
      for (const [id, entry] of entries) ages.set(id, time - entry.start);
      for (const [id, age] of impacts) ages.set(motionKey.impact(id), age);
      return ages;
    },
  };
}

export type PlaybackClock = ReturnType<typeof createPlaybackClock>;
