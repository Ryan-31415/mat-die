/** Evaluation-only observer. Never returns a value to a game/AI decision. */
export interface Stage5Event { kind: string; payload: unknown }
let sink: ((event: Stage5Event) => void) | undefined;
export const stage5Enabled = () => sink !== undefined;
export function setStage5Sink(next?: (event: Stage5Event) => void) { sink = next; }
export function stage5Emit(kind: string, payload: unknown) {
  if (sink) sink({ kind, payload: structuredClone(payload) });
}
