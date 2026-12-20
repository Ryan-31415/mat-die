import { CHARACTERS } from '@/types/game';

// Changes to the input contract require a new version.
export const FEATURE_VERSION = 2;
export const characterOrder = Object.keys(CHARACTERS).sort();
export const FEATURES = [
  'distance', 'height', 'closing', 'vertical', 'facing', 'grounded', 'inRange', 'aligned',
  'attackReady', 'attackWait', 'skillReady', 'skillWait', 'mana', 'ultimateReady', 'charge',
  'attacking', 'casting', 'ultimate', 'shield', 'disabled', 'fullManaTime', 'attackRhythm',
  'selfHp', 'enemyHp', 'selfMana', 'selfAttackWait', 'selfSkillWait', 'clock', 'overtime',
  'ownRange', 'wallSpace', 'observationAge',
  'manaChange', 'recentTurn', 'relativeReach', 'skillManaReady', 'chargeAtMax',
  ...characterOrder.map(id => 'enemy.' + id), ...characterOrder.map(id => 'self.' + id),
];
export type ModelKind = 'timing' | 'strategy';
export const TIMING_OUTPUTS = { windows: 6, fine: 24, lead: 12 } as const;
export type TimingFormat = keyof typeof TIMING_OUTPUTS;
export interface Layer { weights: number[]; bias: number[] }
export interface Network {
  version: number;
  kind: ModelKind;
  features: string[];
  layers: Layer[];
  name: string;
  timingFormat?: TimingFormat;
  // Development-set counts for predictions in the next 1–9 ticks.
  evidence?: { high: number; hits: number }[];
}
export interface Models {
  timing?: Network;
  strategy?: Network;
}
export type Condition = 'rules' | 'shadow' | 'timing' | 'strategy' | 'both';
const valid = (values: number[]) => Array.isArray(values) && values.every(n => Number.isFinite(n) && Math.abs(n) <= 100);

// Validate at the artifact boundary, never inside the per-tick path.
export function loadNetwork(value: unknown, kind: ModelKind): Network | undefined {
  const net = value as Network;
  if (!net || net.version !== FEATURE_VERSION || net.kind !== kind || typeof net.name !== 'string' ||
      !net.name.length || net.name.length > 80 ||
      !Array.isArray(net.features) || net.features.length !== FEATURES.length ||
      net.features.some((name, i) => name !== FEATURES[i]) ||
      !Array.isArray(net.layers) || !net.layers.length || net.layers.length > 3) return;
  let size = FEATURES.length;
  if (net.evidence !== undefined && (kind !== 'timing' || !Array.isArray(net.evidence) ||
      net.evidence.length !== 3 || net.evidence.some(e => !e || !Number.isSafeInteger(e.high) ||
        !Number.isSafeInteger(e.hits) || e.hits < 0 || e.hits > e.high))) return;
  for (const layer of net.layers) {
    if (!layer || !valid(layer.bias) || !layer.bias.length || layer.bias.length > 64 ||
        !valid(layer.weights) || layer.weights.length !== size * layer.bias.length) return;
    size = layer.bias.length;
  }
  if (net.timingFormat !== undefined &&
    (kind !== 'timing' || !Object.prototype.hasOwnProperty.call(TIMING_OUTPUTS, net.timingFormat))) return;
  return size === (kind === 'timing' ? TIMING_OUTPUTS[net.timingFormat ?? 'windows'] : 3) ? net : undefined;
}

export function loadModels(value: unknown): Models | undefined {
  const input = value as Models;
  const timing = loadNetwork(input?.timing, 'timing');
  const strategy = loadNetwork(input?.strategy, 'strategy');
  if ((!timing && !strategy) || (input?.timing && !timing) || (input?.strategy && !strategy)) return;
  return { timing, strategy };
}

export function selectModels(models: Models, condition: Condition) {
  if (condition === 'both' && models.timing && models.strategy) return models;
  if (condition === 'timing' && models.timing) return { timing: models.timing };
  if (condition === 'strategy' && models.strategy) return { strategy: models.strategy };
  if (condition === 'shadow' && models.timing) return { timing: models.timing, shadow: true };
}

// Output-major dense layers, ReLU hidden units. Two independent time windows
// per action (multi-label), but exactly one high-level strategy.
export function infer(net: Network, input: number[]) {
  if (input.length !== FEATURES.length || !input.every(Number.isFinite)) return;
  let x = input;
  for (const layer of net.layers) {
    const y = layer.bias.slice();
    let offset = 0;
    for (let i = 0; i < y.length; i++) {
      let sum = y[i];
      for (let j = 0; j < x.length; j++) sum += layer.weights[offset++] * x[j];
      y[i] = layer === net.layers[net.layers.length - 1] ? sum : Math.max(0, sum);
    }
    x = y;
  }
  if (!x.every(Number.isFinite)) return;
  if (net.kind === 'timing') return x.map(v => 1 / (1 + Math.exp(-v)));
  const max = Math.max(...x);
  const exp = x.map(v => Math.exp(v - max));
  const sum = exp.reduce((a, b) => a + b, 0);
  return exp.map(v => v / sum);
}
