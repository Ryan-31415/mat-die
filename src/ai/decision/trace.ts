/** Opt-in evidence from the evaluated policy path. No live world or memory references. */
export type DecisionTrace = (stage: 'goal' | 'decision' | 'movement' | 'combat' | 'input' | 'observation',
  evidence: Record<string, unknown>) => void;
