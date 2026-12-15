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

