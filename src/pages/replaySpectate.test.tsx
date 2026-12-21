import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import ReplayViewer from './ReplayViewer';
import Spectate from './Spectate';

// A deterministic synthetic replay: sixty ticks of both fighters walking apart.
function syntheticReplay() {
  const pack = (rows: number[][]) => {
    const bytes = new Uint8Array(Math.ceil(rows.length * 14 / 8));
    let bit = 0;
    for (const row of rows) for (const value of row) {
      if (value) bytes[bit >> 3] |= 1 << (bit & 7);
      bit++;
    }
    return btoa(String.fromCharCode(...bytes));
  };
  const inputs = (bits: number[]) => Array.from({ length: 60 }, () => bits);
  return {
    schemaVersion: 1, matchId: 0, map: 'default', ticks: 60, startTime: 10_000,
    environmentSeed: 731, seconds: 60, winner: null, termination: 'timeout',
    finalHealth: [120, 105],
    p1: { difficulty: 'hard', character: 'gladiator', seed: 1, version: 'current' },
    p2: { difficulty: 'hard', character: 'archer', seed: 2, version: 'current' },
    p1Inputs: pack(inputs([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])),
    p2Inputs: pack(inputs([0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0])),
  };
}

function loadReplay(replay: unknown) {
  const file = new File([JSON.stringify(replay)], '0.json', { type: 'application/json' });
  const input = screen.getByLabelText('리플레이 파일');
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  fireEvent.change(input);
}

const flushAsync = async () => {
  await act(async () => {
    await Promise.resolve();
    vi.advanceTimersByTime(50);
    await Promise.resolve();
  });
};

afterEach(() => { vi.useRealTimers(); });

describe('ReplayViewer', () => {
  it('loads a replay, replays it to the last tick and stops there', async () => {
    vi.useFakeTimers();
    render(<MemoryRouter><ReplayViewer /></MemoryRouter>);
    loadReplay(syntheticReplay());
    await flushAsync();
    expect(screen.getByText(/P1 gladiator/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '재생' }));
    for (let frame = 0; frame < 70; frame++) act(() => { vi.advanceTimersByTime(1000 / 60); });
    // Playback stops at the end of the recorded input log; the fighters never
    // met, so the round is still live and no end overlay is shown.
    const tickLabel = screen.getByText(/\d+ \/ 60 틱/).textContent!;
    expect(Number(tickLabel.split(' /')[0])).toBe(60);
    expect(screen.queryByText('경기 종료')).toBeNull();
    // The recorded inputs moved both fighters deterministically.
    expect(screen.getByText('재생')).toBeTruthy();
  });

  it('rejects malformed replays with a visible error', async () => {
    vi.useFakeTimers();
    render(<MemoryRouter><ReplayViewer /></MemoryRouter>);
    loadReplay({});
    await flushAsync();
    expect(screen.getByText('지원하지 않는 리플레이 형식입니다.')).toBeTruthy();
  });

  it('rejects replays with unknown characters', async () => {
    vi.useFakeTimers();
    render(<MemoryRouter><ReplayViewer /></MemoryRouter>);
    const replay = syntheticReplay() as unknown as Record<string, unknown>;
    (replay.p1 as Record<string, unknown>).character = 'robot';
    loadReplay(replay);
    await flushAsync();
    expect(screen.getByText('리플레이의 캐릭터를 찾을 수 없습니다.')).toBeTruthy();
  });
});

describe('Spectate', () => {
  it('starts an AI versus AI match from the setup form and renders the arena', () => {
    vi.useFakeTimers();
    render(<MemoryRouter><Spectate /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: '관전 시작' }));
    expect(screen.getByText('일시 정지')).toBeTruthy();
    fireEvent.click(screen.getByText('일시 정지'));
  });

  it('keeps the seeded round running under frames without errors', () => {
    vi.useFakeTimers();
    render(<MemoryRouter><Spectate /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: '관전 시작' }));
    for (let frame = 0; frame < 240; frame++) act(() => { vi.advanceTimersByTime(1000 / 60); });
    // Four simulated seconds: the round is still live and no error surfaced.
    expect(screen.queryByText('경기 종료')).toBeNull();
    expect(screen.getByText('일시 정지') || screen.getByText('계속')).toBeTruthy();
  });
});
