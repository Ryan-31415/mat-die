const MAX_BYTES = 2 * 1024 * 1024;

export interface ReplayDiagnostics {
  first: number;
  last: number;
  truncated: boolean;
  rows: Array<{ tick: number; events: unknown[]; players: unknown[]; combat?: unknown }>;
}

export function parseReplayDiagnostics(input: unknown, replayDigest: string, replayTicks: number): ReplayDiagnostics {
  const value = input as (ReplayDiagnostics & { schemaVersion: number; provenance: { replay: string; ticks: number; round: number } }) | null;
  if (!value || value.schemaVersion !== 1 || value.provenance?.replay !== replayDigest ||
    value.provenance?.ticks !== replayTicks || value.provenance?.round !== 1) {
    throw new Error('진단 파일의 경기 또는 버전이 일치하지 않습니다.');
  }
  const { first, last, rows, truncated } = value;
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 1 || last < first ||
    last > replayTicks || last - first >= 600 || typeof truncated !== 'boolean' || !Array.isArray(rows) ||
    rows.length > last - first + 1 || (!truncated && rows.length !== last - first + 1) ||
    rows.some((row, i) => !row || row.tick !== first + i || !Array.isArray(row.events) ||
      !Array.isArray(row.players) || row.players.length !== 2)) throw new Error('잘못된 AI 진단 데이터입니다.');
  return { first, last, rows, truncated };
}

export async function readReplayDiagnostics(file: File, replayText: string, ticks: number) {
  if (file.size > MAX_BYTES) throw new Error('AI 진단 파일이 너무 큽니다.');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(replayText));
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return parseReplayDiagnostics(JSON.parse(await file.text()), hex, ticks);
}
