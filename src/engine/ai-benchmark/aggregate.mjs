// Summary aggregation, including per-delivery attack metrics and paired
// statistics. Diagnostic numeric leaves are summed through flattenNumbers.
import { flattenNumbers } from './match.mjs';
import { mergeAITimingProfile, rawDecisionPercentiles, summarizeAITimingProfile } from './profile.mjs';

/** Wilson score interval; conservative coverage for binomial proportions. */
export function wilsonInterval(successes, trials, z = 1.959963984540054) {
  if (!trials) return { low: null, high: null };
  const p = successes / trials;
  const denominator = 1 + z * z / trials;
  const center = (p + z * z / (2 * trials)) / denominator;
  const spread = z * Math.sqrt(p * (1 - p) / trials + z * z / (4 * trials * trials)) / denominator;
  return { low: Math.max(0, center - spread), high: Math.min(1, center + spread) };
}

/**
 * Exact two-sided binomial test on discordant seat pairs (McNemar), applied to
 * versus runs. A seat pair votes once when the same version wins both seats or
 * splits the seats; the p-value tests the split direction.
 */
export function mcnemarSeats(results) {
  const pairs = new Map();
  for (const match of results) {
    const group = pairs.get(match.pair) ?? [];
    group.push(match);
    pairs.set(match.pair, group);
  }
  let currentWinsBothSeats = 0, baselineWinsBothSeats = 0;
  let currentOnlyUnswapped = 0, currentOnlySwapped = 0;
  let tiedPairs = 0, usablePairs = 0;
  for (const group of pairs.values()) {
    if (group.length !== 2) continue;
    const unswapped = group.find(match => match.swap === false);
    const swapped = group.find(match => match.swap === true);
    if (!unswapped || !swapped) continue;
    if (unswapped.winner === null || unswapped.winner === 'draw' ||
      swapped.winner === null || swapped.winner === 'draw') { tiedPairs++; continue; }
    usablePairs++;
    // swap=false seats the current version as p1; swap=true seats it as p2.
    const currentWinsUnswapped = unswapped.winner === 1;
    const currentWinsSwapped = swapped.winner === 2;
    if (currentWinsUnswapped && currentWinsSwapped) currentWinsBothSeats++;
    else if (!currentWinsUnswapped && !currentWinsSwapped) baselineWinsBothSeats++;
    else if (currentWinsUnswapped) currentOnlyUnswapped++;
    else currentOnlySwapped++;
  }
  const discordant = currentOnlyUnswapped + currentOnlySwapped;
  let pValue = null;
  if (discordant) {
    const smallerCount = Math.min(currentOnlyUnswapped, currentOnlySwapped);
    if (discordant - 2 * smallerCount <= 1) pValue = 1;
    else {
      // Start at the observed count to avoid overflow in the coefficient
      // and underflow at k=0 when the pair count is large.
      let logMass = -discordant * Math.LN2;
      for (let k = 1; k <= smallerCount; k++) logMass += Math.log((discordant - k + 1) / k);
      let relativeMass = 1;
      let relativeTail = 1;
      for (let k = smallerCount; k > 0; k--) {
        relativeMass *= k / (discordant - k + 1);
        relativeTail += relativeMass;
      }
      pValue = Math.min(1, Math.exp(logMass + Math.log(2 * relativeTail)));
    }
  }
  return {
    usablePairs, tiedPairs, discordant,
    currentWinsBothSeats, baselineWinsBothSeats,
    currentOnlyUnswapped, currentOnlySwapped, pValue,
  };
}

function summarize(results, matchups) {
  const groups = new Map();
  const add = (group, key, win, player, match) => {
    const id = group + ':' + key;
    const row = groups.get(id) ?? {
      group, key, games: 0, wins: 0, draws: 0, losses: 0, unfinished: 0,
      koGames: 0, timeoutGames: 0, koWins: 0, timeoutWins: 0,
      health: 0, healthRatio: 0, mana: 0, simulatedMs: 0, decisions: 0, observations: 0, attempts: 0, hits: 0,
      effectiveDamage: 0, receivedDamage: 0, diagnosticGames: 0, profiledGames: 0,
    };
    row.games++;
    if (win === null) row.unfinished++;
    else if (win === 'draw') row.draws++;
    else if (win) row.wins++;
    else row.losses++;
    if (match.termination === 'ko') { row.koGames++; if (win === true) row.koWins++; }
    if (match.termination === 'timeout') { row.timeoutGames++; if (win === true) row.timeoutWins++; }
    row.health += player.health;
    row.healthRatio += player.healthRatio;
    row.mana += player.mana;
    row.simulatedMs += match.simulatedMs;
    row.decisions += player.decisions;
    row.observations += player.observations;
    if (player.aiTiming) {
      row.profiledGames++;
      row._aiTiming = mergeAITimingProfile(row._aiTiming, player.aiTiming);
    }
    if (player.decisionSamplesMs && group === 'all') {
      const samples = row._decisionSamples ??= [];
      for (const duration of player.decisionSamplesMs) samples.push(duration);
    }
    if (player.attempts !== undefined) {
      row.diagnosticGames++;
      const { health, maxHealth, healthRatio, mana, decisions, observations, aiTiming, decisionSamplesMs,
        behavior, version, stagnation, ...metrics } = player;
      void stagnation;
      for (const [name, value] of Object.entries(flattenNumbers(metrics))) row[name] = (row[name] ?? 0) + value;
    }
    if (player.behavior && group === 'all') {
      // Behavioral counters are means over games, not sums.
      const summary = row._behavior ??= { ticks: 0, games: 0 };
      summary.ticks += player.behavior.ticks;
      summary.games++;
      for (const key of ['idleTicks', 'longestIdleTicks', 'goalChanges', 'goalRepeats', 'strategyChanges',
        'maxProgressStallMs', 'stalledDecisions', 'failedJumps']) summary[key] = (summary[key] ?? 0) + player.behavior[key];
    }
    if (player.stagnation) {
      const summary = row._stagnation ??= { games: 0, ms: 0, time: 0, count: 0, longest: 0, staticMs: 0, dynamicMs: 0, strategicMs: 0, attempts: 0, resolved: 0 };
      const p = player.stagnation;
      summary.games++; summary.ms += p.stagnationMs; summary.time += match.simulatedMs;
      summary.count += p.stagnationCount; summary.longest = Math.max(summary.longest, p.longestStagnationMs);
      summary.staticMs += p.staticStagnationMs; summary.dynamicMs += p.dynamicStagnationMs;
      summary.strategicMs += p.strategicWaitMs; summary.attempts += p.resolutionAttempts; summary.resolved += p.resolvedStagnations;
      if (p.appliedResolutionAttempts !== undefined) {
        summary.appliedGames = (summary.appliedGames ?? 0) + 1;
        summary.appliedAttempts = (summary.appliedAttempts ?? 0) + p.appliedResolutionAttempts;
        summary.appliedResolved = (summary.appliedResolved ?? 0) + p.appliedResolvedStagnations;
      }
    }
    groups.set(id, row);
  };
  for (const match of results) {
    for (let i = 0; i < 2; i++) {
      const own = i === 0 ? match.p1 : match.p2;
      const opponent = i === 0 ? match.p2 : match.p1;
      const win = match.winner === null ? null : match.winner === 'draw' ? 'draw' : match.winner === i + 1;
      const player = match.players[i];
      add('all', own.version ? own.version + ':' + own.difficulty : own.difficulty, win, player, match);
      if (own.difficulty !== opponent.difficulty) {
        add('crossDifficulty', own.difficulty, win, player, match);
        add('character', own.difficulty + '/' + own.character, win, player, match);
        add('map', own.difficulty + '/' + match.map, win, player, match);
      }
      if (matchups === 'balance') {
        add('balanceCharacter', own.difficulty + '/' + own.character, win, player, match);
        add('balanceMatchup', own.difficulty + '/' + own.character + '/' + opponent.character, win, player, match);
      }
      if (matchups === 'versus') {
        add('versusVersion', (own.version ?? 'current') + '/' + own.difficulty, win, player, match);
        if (!own.version) {
          add('versusCharacter', own.difficulty + '/' + own.character, win, player, match);
          add('versusMap', match.map, win, player, match);
        }
      }
      add('pair', own.difficulty + '/' + opponent.difficulty, win, player, match);
    }
  }
  return [...groups.values()].map(row => summarizeRow(row, matchups));
}

function summarizeRow({ _aiTiming, _decisionSamples, _behavior, _stagnation, ...row }, matchups) {
  const completed = row.games - row.unfinished;
  const result = {
    ...row,
    ...summarizeAITimingProfile(_aiTiming, row.simulatedMs),
    ...(_decisionSamples?.length ? rawDecisionPercentiles(_decisionSamples, _aiTiming.decision) : {}),
    ...(_aiTiming ? {
      aiDecisionsPerSimSecond: row.simulatedMs > 0 ? _aiTiming.decision.count * 1000 / row.simulatedMs : null,
      aiDecisionMsPerSimSecond: row.simulatedMs > 0 ? _aiTiming.decision.totalMs * 1000 / row.simulatedMs : null,
      aiStepMsPerSimSecond: row.simulatedMs > 0 ? _aiTiming.step.totalMs * 1000 / row.simulatedMs : null,
      aiDecisionShareOfStep: _aiTiming.step.totalMs > 0 ? _aiTiming.decision.totalMs / _aiTiming.step.totalMs : null,
    } : {}),
    completedGames: completed,
    winRate: completed ? row.wins / completed : null,
    scoreRate: completed ? (row.wins + 0.5 * row.draws) / completed : null,
    winRateCI: wilsonInterval(row.wins, completed),
    scoreRateCI: wilsonInterval(row.wins + 0.5 * row.draws, completed),
    meanHealth: row.health / row.games,
    meanHealthRatio: row.healthRatio / row.games,
    meanMana: row.mana / row.games,
    meanSimulatedMs: row.simulatedMs / row.games,
    hitsPerAttempt: row.diagnosticGames && row.attempts ? row.hits / row.attempts : null,
  };
  if (_behavior) {
    const games = _behavior.games;
    result.behaviorGames = games;
    result.meanBehaviorTicks = _behavior.ticks / games;
    result.meanIdleRate = _behavior.idleTicks / Math.max(1, _behavior.ticks);
    result.meanLongestIdleTicks = _behavior.longestIdleTicks / games;
    result.meanGoalChanges = _behavior.goalChanges / games;
    result.meanGoalRepeats = _behavior.goalRepeats / games;
    result.meanStrategyChanges = _behavior.strategyChanges / games;
    result.meanMaxProgressStallMs = _behavior.maxProgressStallMs / games;
    result.meanStalledDecisions = _behavior.stalledDecisions / games;
    result.meanFailedJumps = _behavior.failedJumps / games;
  }
  if (_stagnation) {
    const t = _stagnation;
    Object.assign(result, { stagnationGames: t.games, meanStagnationCount: t.count / t.games,
      meanStagnationMs: t.ms / t.games, stagnationRate: t.ms / Math.max(1, t.time),
      longestStagnationMs: t.longest, meanStaticStagnationMs: t.staticMs / t.games,
      meanDynamicStagnationMs: t.dynamicMs / t.games, meanStrategicWaitMs: t.strategicMs / t.games,
      resolutionAttempts: t.attempts, resolvedStagnations: t.resolved,
      resolutionRate: t.attempts ? t.resolved / t.attempts : null,
      ...(t.appliedGames ? { appliedStagnationGames: t.appliedGames, appliedResolutionAttempts: t.appliedAttempts,
        appliedResolvedStagnations: t.appliedResolved, appliedResolutionRate: t.appliedAttempts ? t.appliedResolved / t.appliedAttempts : null } : {}) });
  }
  void matchups;
  return result;
}

export { summarize };

const csv = rows => {
  if (!rows.length) return '';
  const keys = [...new Set(rows.flatMap(row => Object.keys(row)))];
  const cell = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
  return [keys.map(cell).join(','), ...rows.map(row => keys.map(key => cell(row[key])).join(','))].join('\n') + '\n';
};

function matchCsvRow(match) {
  const { p1, p2, players, replay, stagnation, ...base } = match;
  const row = { ...base, p1Difficulty: p1.difficulty, p1Character: p1.character, p1Seed: p1.seed,
    p2Difficulty: p2.difficulty, p2Character: p2.character, p2Seed: p2.seed };
  if (stagnation) Object.assign(row, flattenNumbers(stagnation, 'match'));
  if (p1.version) row.p1Version = p1.version;
  if (p2.version) row.p2Version = p2.version;
  for (let i = 0; i < 2; i++) {
    Object.assign(row, flattenNumbers(players[i], 'p' + (i + 1)));
    if (players[i].aiTiming) for (const phase of Object.keys(players[i].aiTiming)) {
      const timing = players[i].aiTiming[phase];
      for (const key of ['meanMs', 'p50UpperMs', 'p95UpperMs', 'p99UpperMs']) {
        if (key in timing) row['p' + (i + 1) + '_aiTiming_' + phase + '_' + key] = timing[key];
      }
    }
  }
  return row;
}

export { csv, matchCsvRow };
