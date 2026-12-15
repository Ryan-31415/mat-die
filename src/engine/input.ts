export interface KeyboardState {
  // Player 1 controls
  w: boolean;
  a: boolean;
  s: boolean;
  d: boolean;
  space: boolean;
  f: boolean;
  g: boolean;
  h: boolean;
  // Player 2 controls
  arrowUp: boolean;
  arrowDown: boolean;
  arrowLeft: boolean;
  arrowRight: boolean;
  enter: boolean;
  shift: boolean;
  backslash: boolean;
}

export const EMPTY_INPUT: KeyboardState = {
  w: false,
  a: false,
  s: false,
  d: false,
  space: false,
  f: false,
  g: false,
  h: false,
  arrowUp: false,
  arrowDown: false,
  arrowLeft: false,
  arrowRight: false,
  enter: false,
  shift: false,
  backslash: false,
};

type GameKey = keyof KeyboardState;

export function createInputBuffer() {
  const pending: { key: GameKey; down: boolean; at: number }[] = [];
  let held = EMPTY_INPUT;
  let received = EMPTY_INPUT;

  return {
    push(key: GameKey, down: boolean, at: number) {
      if (received[key] === down) return false;
      received = { ...received, [key]: down };
      pending.push({ key, down, at });
      return true;
    },
    read(at: number) {
      if (!pending.length || pending[0].at > at) return held;
      held = { ...held };
      const presses: GameKey[] = [];
      let consumed = 0;
      while (consumed < pending.length && pending[consumed].at <= at) {
        const { key, down } = pending[consumed++];
        held[key] = down;
        if (down) presses.push(key);
      }
      pending.splice(0, consumed);
      // A press and release between ticks still supplies one tick of input.
      let sampled = held;
      for (const key of presses) {
        if (sampled[key]) continue;
        if (sampled === held) sampled = { ...held };
        sampled[key] = true;
      }
      return sampled;
    },
    clear() {
      pending.length = 0;
      held = EMPTY_INPUT;
      received = EMPTY_INPUT;
    },
  };
}

