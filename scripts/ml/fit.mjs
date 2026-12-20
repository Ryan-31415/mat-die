// CPU reference trainer. The game imports only the layer format and forward pass.
import assert from 'node:assert/strict';

export function network(arena, kind, seed, hidden = [32, 16], timingFormat = 'windows') {
  const random = arena.seededRandom(seed);
  let width = arena.FEATURES.length;
  const outputs = { windows: 6, fine: 24, lead: 12 };
  const layers = [...hidden, kind === 'timing' ? outputs[timingFormat] : 3].map(size => {
    const limit = Math.sqrt(6 / (width + size));
    const weights = Array.from({ length: width * size }, () => (random.next() * 2 - 1) * limit);
    width = size;
    return { weights, bias: Array(size).fill(0) };
  });
  return { version: arena.FEATURE_VERSION, features: arena.FEATURES, name: kind + '-' + seed +
    (timingFormat === 'windows' ? '' : '-' + timingFormat), kind, layers,
    ...(timingFormat === 'windows' ? {} : { timingFormat }) };
}

function forward(net, input) {
  const x = [input];
  for (const { weights, bias } of net.layers) {
    const previous = x.at(-1);
    x.push(bias.map((b, i) => {
      for (let j = 0; j < previous.length; j++) b += previous[j] * weights[i * previous.length + j];
      return x.length === net.layers.length ? b : Math.max(0, b);
    }));
  }
  const logits = x.at(-1);
  if (net.kind === 'timing') x.push(logits.map(z => 1 / (1 + Math.exp(-z))));
  else {
    const max = Math.max(...logits);
    const exps = logits.map(z => Math.exp(z - max));
    const sum = exps.reduce((a, b) => a + b, 0);
    x.push(exps.map(v => v / sum));
  }
  return x;
}

export function checkExport(arena, net, cases) {
  const loaded = arena.loadNetwork(JSON.parse(JSON.stringify(net)), net.kind);
  assert(loaded, 'Invalid exported network');
  for (const input of cases) {
    const reference = forward(net, input).at(-1);
    const inferred = arena.infer(loaded, input);
    assert(inferred && reference.every((v, i) => Math.abs(v - inferred[i]) <= 1e-7), 'Runtime and training outputs differ');
  }
}

// For timing use independent binary cross entropy, omitting censored windows.
// For policy gradient use -advantage * log pi(executed action | observation).
export function step(net, rows, rate, optimizer) {
  const grads = net.layers.map(({ weights, bias }) => ({
    weights: new Float64Array(weights.length), bias: new Float64Array(bias.length),
  }));
  for (const row of rows) {
    const x = forward(net, row.features);
    let delta = x.at(-1).map((v, i) => {
      if (net.kind === 'strategy') {
        // The logged action distribution includes the same legality mask as
        // the runtime. Never backpropagate into a vetoed alternative.
        return row.advantage * ((row.probabilities?.[i] ?? v) - Number(i === row.action));
      }
      if (net.timingFormat === 'lead' && i >= 8) {
        const target = row.remaining[i - 8];
        return target < 0 ? 0 : (v - target) * v * (1 - v);
      }
      const target = net.timingFormat
        ? (i < 8 ? row.extended[i] : row.fine[i - 8]) : row.labels[i];
      if (target < 0) return 0;
      // Focus the rare heads on plausible cast opportunities. The weight
      // depends on visible readiness, never on the future label. Holding a
      // full gauge and actually spending it keep the same relative weight.
      const action = i < 8 ? Math.floor(i / 2) : Math.floor((i - 8) / 4);
      const focus = action === 2 ? (row.features[12] >= 0.90 ? 10 : 0.3) :
        action === 1 ? (row.features[11] <= 0.4 ? 2 : 0.5) : 1;
      return (v - target) * focus;
    });
    for (let k = net.layers.length - 1; k >= 0; k--) {
      const layer = net.layers[k], grad = grads[k], input = x[k];
      const previous = new Float64Array(input.length);
      for (let i = 0; i < delta.length; i++) {
        const d = delta[i];
        grad.bias[i] += d;
        for (let j = 0; j < input.length; j++) {
          const idx = i * input.length + j;
          grad.weights[idx] += d * input[j];
          if (k && input[j] > 0) previous[j] += layer.weights[idx] * d;
        }
      }
      delta = previous;
    }
  }
  if (optimizer) optimizer.t++;
  for (const [i, layer] of net.layers.entries()) for (const name of ['weights', 'bias']) {
    const target = layer[name], gradient = grads[i][name];
    const m = optimizer?.first[i][name], v = optimizer?.second[i][name];
    const scale = optimizer ? Math.sqrt(1 - 0.999 ** optimizer.t) / (1 - 0.9 ** optimizer.t) : 1;
    for (let j = 0; j < target.length; j++) {
      let d = gradient[j] / rows.length;
      if (optimizer) {
        m[j] = 0.9 * m[j] + 0.1 * d;
        v[j] = 0.999 * v[j] + 0.001 * d * d;
        d = scale * m[j] / (Math.sqrt(v[j]) + 1e-8);
      }
      target[j] = Math.fround(target[j] - rate * d);
    }
  }
}

export function adam(net) {
  const moments = () => net.layers.map(layer => ({
    weights: Array(layer.weights.length).fill(0), bias: Array(layer.bias.length).fill(0),
  }));
  return { first: moments(), second: moments(), t: 0 };
}

export function trainTiming(arena, rows, seed, epochs, hidden, format) {
  const net = network(arena, 'timing', seed, hidden, format);
  const rng = arena.seededRandom(seed ^ 731);
  const shuffled = rows.slice();
  const optimizer = adam(net);
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    for (let j = 0; j < shuffled.length; j += 64) {
      step(net, shuffled.slice(j, j + 64), 0.004 / Math.sqrt(1 + epoch / 4), optimizer);
    }
  }
  checkExport(arena, net, shuffled.slice(0, 64).map(row => row.features));
  return net;
}

// One decision stump per event/window, split selected on training Brier loss.
export function stumps(rows) {
  return Array.from({ length: 6 }, (_, head) => {
    let best = { loss: Infinity };
    const valid = rows.filter(row => row.labels[head] >= 0);
    const count = valid.length, positives = valid.reduce((n, row) => n + row.labels[head], 0);
    for (let i = 0; i < rows[0].features.length; i++) for (const cut of [0.01, 0.3, 0.7]) {
      let left = 0, hit = 0;
      for (const row of valid) if (row.features[i] < cut) { left++; hit += row.labels[head]; }
      const low = (hit + 1) / (left + 2), high = (positives - hit + 1) / (count - left + 2);
      const loss = left * low * (1 - low) + (count - left) * high * (1 - high);
      if (loss < best.loss) best = { i, cut, low, high, loss };
    }
    return best;
  });
}

export function extendedReport(rows, predict, format) {
  if (!format || format === 'windows') return null;
  const report = ['attack', 'skill', 'ultimate', 'release'].map(action =>
    ({ action, positives: 0, warnings: 0, hits: 0, errors: [] }));
  for (const row of rows) {
    const scores = predict(row.features);
    for (const [i, entry] of report.entries()) {
      for (const j of [2 * i, 2 * i + 1]) {
        if (row.extended[j] < 0) continue;
        const warning = scores[j] >= 0.5;
        entry.positives += row.extended[j];
        entry.warnings += Number(warning);
        entry.hits += warning ? row.extended[j] : 0;
      }
      if (row.remaining[i] < 0) continue;
      const fine = format === 'fine' ? scores.slice(8 + 4 * i, 12 + 4 * i) : null;
      const estimate = fine ? [2.5, 7, 13, 20.5][fine.indexOf(Math.max(...fine))] : scores[8 + i] * 24;
      entry.errors.push(estimate - row.remaining[i] * 24);
    }
  }
  return report.map(({ errors, ...entry }) => {
    const absolute = errors.map(Math.abs).sort((a, b) => a - b);
    return { ...entry, timed: errors.length, early: errors.filter(x => x < 0).length,
      medianErrorTicks: absolute[Math.ceil(absolute.length / 2) - 1] ?? null,
      p95ErrorTicks: absolute[Math.ceil(absolute.length * 0.95) - 1] ?? null };
  });
}

export function predictionReport(rows, predict) {
  const heads = ['attack-1', 'attack-2', 'skill-1', 'skill-2', 'ultimate-1', 'ultimate-2'].map(name =>
    ({ name, samples: 0, positives: 0, predicted: 0, truePositive: 0, brier: 0, lead: 0, high: 0, highHits: 0,
      bins: Array.from({ length: 10 }, () => ({ count: 0, p: 0, hits: 0 })) }));
  for (const row of rows) {
    const scores = predict(row.features, row);
    for (const [i, h] of heads.entries()) {
      const y = row.labels[i], p = scores[i];
      if (y < 0) continue;
      h.samples++; h.positives += y; h.brier += (p - y) ** 2;
      const bin = h.bins[Math.min(9, Math.floor(p * 10))];
      bin.count++; bin.p += p; bin.hits += y;
      if (p >= 0.5) { h.predicted++; h.truePositive += y; if (y) h.lead += row.leads[i]; }
      if (p >= 0.75) { h.high++; h.highHits += y; }
    }
  }
  return heads.map(h => ({ ...h, brier: h.samples ? h.brier / h.samples : null,
    calibrationError: h.samples ? h.bins.reduce((sum, b) => sum + Math.abs(b.hits - b.p), 0) / h.samples : null,
    precision: h.predicted ? h.truePositive / h.predicted : null, recall: h.positives ? h.truePositive / h.positives : null,
    meanLeadMs: h.truePositive ? h.lead * 1000 / 60 / h.truePositive : null }));
}
