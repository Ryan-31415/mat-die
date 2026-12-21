import type { KeyboardState } from '@/engine/input';

interface KeyBinding {
  key: string;
  input: keyof KeyboardState;
  label: string;
}

interface PlayerControls {
  movement: KeyBinding[];
  attack: KeyBinding;
  skill: KeyBinding;
  ultimate: KeyBinding;
}

export const PLAYER_CONTROLS: readonly [PlayerControls, PlayerControls] = [
  {
    movement: [
      { key: 'w', input: 'w', label: 'W' },
      { key: 'a', input: 'a', label: 'A' },
      { key: 's', input: 's', label: 'S' },
      { key: 'd', input: 'd', label: 'D' },
    ],
    attack: { key: 'f', input: 'f', label: 'F' },
    skill: { key: 'g', input: 'g', label: 'G' },
    ultimate: { key: 'h', input: 'h', label: 'H' },
  },
  {
    movement: [
      { key: 'arrowup', input: 'arrowUp', label: '↑' },
      { key: 'arrowleft', input: 'arrowLeft', label: '←' },
      { key: 'arrowdown', input: 'arrowDown', label: '↓' },
      { key: 'arrowright', input: 'arrowRight', label: '→' },
    ],
    attack: { key: 'shift', input: 'shift', label: 'Shift' },
    skill: { key: 'enter', input: 'enter', label: 'Enter' },
    ultimate: { key: '\\', input: 'backslash', label: '\\' },
  },
];

export const KEY_BINDINGS: ReadonlyMap<string, keyof KeyboardState> = new Map([
  [' ', 'space'],
  ...PLAYER_CONTROLS.flatMap(({ movement, attack, skill, ultimate }) =>
    [...movement, attack, skill, ultimate].map(({ key, input }) => [key, input] as const),
  ),
]);
