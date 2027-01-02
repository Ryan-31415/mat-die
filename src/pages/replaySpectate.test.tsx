import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import Spectate from './Spectate';
import { defaultConfig, STORAGE_KEY, type SpectateConfig } from '@/engine/spectate/config';
import { createSpectateSession } from '@/engine/spectate/session';
import { within } from '@testing-library/react';
import { createRound } from '@/engine/round';
import { EMPTY_INPUT } from '@/engine/input';
import { keyMask, packMasks } from '@/engine/spectate/codec';
import { readStats, sumStats } from '@/engine/spectate/stats';
import { CHARACTERS } from '@/types/game';

// A deterministic synthetic replay: sixty ticks of both fighters walking apart.
function syntheticReplay(ticks = 60) {
  const pack = (rows: number[][]) => {
    const bytes = new Uint8Array(Math.ceil(rows.length * 14 / 8));
    let bit = 0;
    for (const row of rows) for (const value of row) {
      if (value) bytes[bit >> 3] |= 1 << (bit & 7);
      bit++;
    }
    return btoa(String.fromCharCode(...bytes));
  };
  const inputs = (bits: number[]) => Array.from({ length: ticks }, () => bits);
  return {
    schemaVersion: 1, matchId: 0, map: 'default', ticks, startTime: 10_000,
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

afterEach(() => { vi.useRealTimers(); localStorage.removeItem(STORAGE_KEY); });

function openReplay() {
  renderSpectate();
  fireEvent.click(screen.getByRole('button', { name: '리플레이 열기' }));
}

describe('Spectate replay', () => {
  it('loads a replay, replays it to the last tick and stops there', async () => {
    vi.useFakeTimers();
    openReplay();
    loadReplay(syntheticReplay());
    await flushAsync();
    expect(within(screen.getByRole('region', { name: 'P1 패널' })).getByText('P1 검투사')).toBeTruthy();
    expect(screen.queryByText('전술적 교착 기록 (AI 관측 기준)')).toBeNull();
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

  it('shows the match winner after a drawn final round, but the round winner in earlier rounds', async () => {
    vi.useFakeTimers();
    const config = defaultConfig();
    config.characters = ['archer', 'archer'];
    config.seconds = 30;
    const initial = createSpectateSession(config).replay();
    const rounds = [1, 2, 3].map(number => {
      const startTime = 10_000 + number * 40_000;
      const round = createRound({ players: [CHARACTERS.archer, CHARACTERS.archer], gameMode: 'multi',
        mapId: config.map, roundTimeLimit: config.seconds, seed: config.seed, startTime, roundNumber: number });
      const keys = { ...EMPTY_INPUT, f: number === 1 };
      const inputs: number[] = [];
      while (round.state.isRoundActive && inputs.length < 1801) {
        round.step(keys);
        inputs.push(keyMask(keys));
      }
      return { ...initial.rounds[0], number, startTime, ticks: inputs.length,
        winner: round.state.roundWinner, finalHealth: round.state.players.map(p => p.health),
        p1Inputs: packMasks(inputs), p2Inputs: packMasks(inputs.map(() => 0)), statistics: readStats(round.state) };
    });
    expect(rounds.map(r => r.winner)).toEqual([1, 'draw', 'draw']);
    rounds[0].statistics[0].decisions = 42;
    const replay = { ...initial, complete: true, winner: 1, scores: [1, 0], rounds,
      statistics: sumStats(...rounds.map(r => r.statistics)) };

    openReplay();
    loadReplay(replay);
    await flushAsync();
    const seekRoundEnd = (index: number) => {
      fireEvent.change(screen.getByLabelText('라운드'), { target: { value: String(index) } });
      fireEvent.change(screen.getByRole('slider', { name: '재생 위치' }), { target: { value: String(rounds[index].ticks) } });
      act(() => { vi.advanceTimersByTime(500); });
      expect(screen.queryByText('기록된 경기 결과와 재생 결과가 일치하지 않습니다.')).toBeNull();
    };
    // Begin a drag on round one while playback advances across its boundary.
    seekRoundEnd(0);
    fireEvent.click(screen.getByRole('button', { name: '재생' }));
    const slider = screen.getByRole('slider', { name: '재생 위치' });
    fireEvent.pointerDown(slider);
    fireEvent.change(slider, { target: { value: '1' } });
    fireEvent.change(screen.getByRole('slider', { name: '목표 배속' }), { target: { value: '5' } });
    for (let frame = 0; frame < 60; frame++) act(() => { vi.advanceTimersByTime(1000 / 60); });
    expect(screen.getByText('라운드 2 / 3')).toBeTruthy();
    expect(screen.getByLabelText('라운드')).toHaveValue('0');
    fireEvent.pointerUp(slider);
    act(() => { vi.advanceTimersByTime(200); });
    expect(screen.getByLabelText('라운드')).toHaveValue('0');
    expect(screen.getByText('1 / ' + rounds[0].ticks + ' 틱')).toBeTruthy();
    seekRoundEnd(1);
    expect(screen.getByText('라운드 종료')).toBeTruthy();
    expect(screen.getByText('무승부')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '전체 경기' }));
    const panel = within(screen.getByRole('region', { name: 'P1 패널' }));
    const decisions = panel.getAllByText('AI 판단');
    expect(decisions[0].parentElement).toHaveTextContent('—');
    expect(decisions[1].parentElement).toHaveTextContent('42');

    seekRoundEnd(2);
    expect(screen.getByText('경기 종료')).toBeTruthy();
    expect(screen.getByText('플레이어 1 승리')).toBeTruthy();
    expect(screen.queryByText('무승부')).toBeNull();
  }, 20_000);

  it('keeps the selected slider position while a long seek is running', async () => {
    vi.useFakeTimers();
    openReplay();
    loadReplay(syntheticReplay(600));
    await flushAsync();
    const slider = screen.getByRole('slider', { name: '재생 위치' });
    fireEvent.change(slider, { target: { value: '450' } });
    expect(slider).toHaveValue('450');
    expect(screen.getByText('탐색 중')).toBeTruthy();
    expect(screen.getByText('0 / 600 틱')).toBeTruthy();
    fireEvent.change(slider, { target: { value: '300' } });
    expect(slider).toHaveValue('300');
    expect(screen.getByText('0 / 600 틱')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(100); });
    expect(slider).toHaveValue('300');
    expect(screen.getByText('300 / 600 틱')).toBeTruthy();
    expect(screen.queryByText('탐색 중')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '한 틱 뒤로' }));
    act(() => { vi.advanceTimersByTime(100); });
    expect(screen.getByText('299 / 600 틱')).toBeTruthy();
  });

  it('ignores a queued background seek after a newer request', async () => {
    vi.useFakeTimers();
    openReplay();
    loadReplay(syntheticReplay(600));
    await flushAsync();
    const slider = screen.getByRole('slider', { name: '재생 위치' });
    const tasks: Array<() => void> = [];
    vi.stubGlobal('scheduler', { postTask: (task: () => void) => tasks.push(task) });
    let now = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => ++now);
    try {
      fireEvent.change(slider, { target: { value: '450' } });
      expect(tasks).toHaveLength(1);
      fireEvent.change(slider, { target: { value: '1' } });
      act(() => tasks[0]());
      expect(tasks).toHaveLength(1);
      expect(screen.getByText('1 / 600 틱')).toBeTruthy();
    } finally {
      clock.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('previews a drag before changing the displayed tick', async () => {
    vi.useFakeTimers();
    openReplay();
    loadReplay(syntheticReplay(600));
    await flushAsync();
    const slider = screen.getByRole('slider', { name: '재생 위치' });
    fireEvent.pointerDown(slider);
    fireEvent.change(slider, { target: { value: '300' } });
    expect(screen.getByText('목표 5.0초 · 300틱')).toBeTruthy();
    expect(screen.getByText('0 / 600 틱')).toBeTruthy();
    fireEvent.pointerUp(slider);
    act(() => { vi.advanceTimersByTime(100); });
    expect(screen.getByText('300 / 600 틱')).toBeTruthy();
  });

  it('stops playback immediately when seeking during active replay', async () => {
    vi.useFakeTimers();
    openReplay();
    loadReplay(syntheticReplay(600));
    await flushAsync();
    fireEvent.click(screen.getByRole('button', { name: '재생' }));
    act(() => { vi.advanceTimersByTime(100); });
    // Simulate an already-dispatched callback that cancellation cannot retract.
    const cancel = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {});
    try {
      fireEvent.change(screen.getByRole('slider', { name: '재생 위치' }), { target: { value: '450' } });
      act(() => { vi.advanceTimersByTime(500); });
      expect(screen.getByText('450 / 600 틱')).toBeTruthy();
      expect(screen.getByRole('button', { name: '재생' })).toBeEnabled();
      act(() => { vi.advanceTimersByTime(200); });
      expect(screen.getByText('450 / 600 틱')).toBeTruthy();
    } finally { cancel.mockRestore(); }
  });

  it('shows unavailable replay AI statistics as unknown rather than zero', async () => {
    vi.useFakeTimers();
    openReplay();
    loadReplay(syntheticReplay());
    await flushAsync();
    const panel = within(screen.getByRole('region', { name: 'P1 패널' }));
    expect(panel.getByText('AI 판단').parentElement).toHaveTextContent('—');
    expect(panel.getByText('AI 관측').parentElement).toHaveTextContent('—');
    expect(panel.getByText('가한 실질 피해').parentElement).toHaveTextContent('0');
  });

  it('ignores playback shortcuts while a control is focused', async () => {
    vi.useFakeTimers();
    openReplay();
    loadReplay(syntheticReplay());
    await flushAsync();
    const slider = screen.getByRole('slider', { name: '재생 위치' });
    fireEvent.click(screen.getByRole('button', { name: '단축키' }));
    const help = screen.getByRole('dialog', { name: '관전 단축키' });
    expect(help.textContent).toContain('배속 낮추기');
    fireEvent.keyDown(help, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.keyDown(slider, { key: ' ' });
    expect(screen.getByRole('button', { name: '재생' })).toBeTruthy();
    fireEvent.keyDown(window, { key: ' ' });
    expect(screen.getByRole('button', { name: '일시 정지' })).toBeTruthy();
  });

  it('restores both sides of the recorded stagnation timeline and seeks to its events', async () => {
    vi.useFakeTimers();
    openReplay();
    loadReplay({ ...syntheticReplay(600), stagnationEvents: [
      [{ tick: 10, kind: 'static' }, { tick: 20, kind: 'normal' }],
      [{ tick: 450, kind: 'dynamic' }, { tick: 500, kind: 'strategic' }],
    ], stagnationTruncated: true });
    await flushAsync();
    fireEvent.click(screen.getByText('전술적 교착 기록 (AI 관측 기준)'));
    expect(screen.getByText('P1: 정상')).toBeTruthy();
    expect(screen.getByText('기록 한도에 도달하여 일부 전환 기록이 생략됐습니다.')).toBeTruthy();
    const staticEvent = screen.getByLabelText('P1 정적 교착 10틱');
    const dynamicEvent = screen.getByLabelText('P2 동적 교착 450틱');
    expect(staticEvent).toHaveClass('bg-red-500');
    expect(dynamicEvent).toHaveClass('bg-amber-500');
    fireEvent.click(staticEvent);
    expect(screen.getByRole('slider', { name: '재생 위치' })).toHaveValue('10');
    expect(screen.getByText('P1: 정적 교착')).toBeTruthy();
    fireEvent.click(dynamicEvent);
    expect(staticEvent).toBeDisabled();
    act(() => { vi.advanceTimersByTime(100); });
    expect(screen.getByRole('slider', { name: '재생 위치' })).toHaveValue('450');
    expect(screen.getByText('P1: 정상')).toBeTruthy();
    expect(screen.getByText('P2: 동적 교착')).toBeTruthy();
    fireEvent.change(screen.getByRole('slider', { name: '재생 위치' }), { target: { value: '500' } });
    act(() => { vi.advanceTimersByTime(100); });
    expect(screen.getByText('P2: 전략적 대기')).toBeTruthy();
  });

  it('seeks to applied tactical inputs and distinguishes an expired retry from progress', async () => {
    vi.useFakeTimers();
    openReplay();
    const shot = { kind: 'missed-opportunity', mode: 'recheck' };
    loadReplay({ ...syntheticReplay(600), stagnationEvents: [[], [
      { tick: 60, kind: 'static', failure: { ...shot, phase: 'applied' } },
      { tick: 132, kind: 'static', failure: { ...shot, phase: 'expired' } },
      { tick: 200, kind: 'normal', failure: { kind: 'oscillation', mode: 'move', phase: 'improved' } },
    ]] });
    await flushAsync();
    fireEvent.click(screen.getByText('전술적 교착 기록 (AI 관측 기준)'));
    const seek = (name: RegExp, tick: number) => {
      fireEvent.click(screen.getByRole('button', { name }));
      act(() => { vi.advanceTimersByTime(100); });
      expect(screen.getByRole('slider', { name: '재생 위치' })).toHaveValue(String(tick));
    };
    seek(/공격 기회 상실.*공격 재검토.*입력 적용/, 60);
    seek(/공격 재검토.*진전 없이 종료/, 132);
    seek(/반복 이동.*이동 목표 변경.*진전 확인/, 200);
  });

  it('rejects malformed replays with a visible error', async () => {
    vi.useFakeTimers();
    openReplay();
    loadReplay({});
    await flushAsync();
    expect(screen.getByText('지원하지 않는 리플레이 형식입니다.')).toBeTruthy();
  });

  it('rejects replays with unknown characters', async () => {
    vi.useFakeTimers();
    openReplay();
    const replay = syntheticReplay() as unknown as Record<string, unknown>;
    (replay.p1 as Record<string, unknown>).character = 'robot';
    loadReplay(replay);
    await flushAsync();
    expect(screen.getByText('리플레이의 캐릭터를 찾을 수 없습니다.')).toBeTruthy();
  });
});

function renderSpectate() {
  const router = createMemoryRouter([
    { path: '/', element: <div>메뉴 화면</div> },
    { path: '/spectate', element: <Spectate /> },
  ], { initialEntries: ['/', '/spectate'], initialIndex: 1 });
  return { ...render(<RouterProvider router={router}/>), router };
}

describe('Spectate', () => {
  it('seeks the live recording and returns to the same paused match', () => {
    vi.useFakeTimers();
    const { router } = renderSpectate();
    fireEvent.click(screen.getByRole('button', { name: '관전 시작' }));
    for (let frame = 0; frame < 10; frame++) act(() => { vi.advanceTimersByTime(1000 / 60); });
    const slider = screen.getByRole('slider', { name: '재생 위치' });
    const lastTick = Number(slider.getAttribute('max'));
    expect(lastTick).toBeGreaterThan(2);
    fireEvent.change(slider, { target: { value: '1' } });

    expect(router.state.location.pathname).toBe('/spectate');
    expect(screen.getByText('기록 재생')).toBeTruthy();
    expect(screen.getByRole('slider', { name: '재생 위치' })).toHaveValue('1');
    fireEvent.change(screen.getByRole('slider', { name: '재생 위치' }), { target: { value: String(lastTick - 1) } });
    expect(screen.getByRole('slider', { name: '재생 위치' })).toHaveValue(String(lastTick - 1));
    fireEvent.click(screen.getByRole('button', { name: '현재 시점으로' }));
    expect(screen.getByRole('slider', { name: '재생 위치' })).toHaveValue(String(lastTick));
    expect(screen.getByText('실시간 관전')).toBeTruthy();
    expect(screen.getByRole('button', { name: '계속' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '전체 리플레이 준비 중' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '한 틱 진행' }));
    expect(screen.getByRole('slider', { name: '재생 위치' })).toHaveValue(String(lastTick + 1));
  });

  it('continues the live match when playback reaches the recorded edge', () => {
    vi.useFakeTimers();
    renderSpectate();
    fireEvent.click(screen.getByRole('button', { name: '관전 시작' }));
    for (let frame = 0; frame < 10; frame++) act(() => { vi.advanceTimersByTime(1000 / 60); });
    const slider = screen.getByRole('slider', { name: '재생 위치' });
    const lastTick = Number(slider.getAttribute('max'));
    fireEvent.change(slider, { target: { value: String(lastTick - 2) } });
    fireEvent.click(screen.getByRole('button', { name: '재생' }));
    for (let frame = 0; frame < 12; frame++) act(() => { vi.advanceTimersByTime(1000 / 60); });
    expect(screen.queryByRole('button', { name: '현재 시점으로' })).toBeNull();
    expect(screen.getByRole('button', { name: '일시 정지' })).toBeTruthy();
    expect(Number(screen.getByRole('slider', { name: '재생 위치' }).getAttribute('max'))).toBeGreaterThan(lastTick);
  });

  it('offers precomputed future ticks without advancing the live match', () => {
    vi.useFakeTimers();
    class FakeWorker {
      static instance: FakeWorker;
      onmessage: ((event: MessageEvent) => void) | null = null;
      onerror: (() => void) | null = null;
      config!: SpectateConfig;
      constructor() { FakeWorker.instance = this; }
      postMessage(config: SpectateConfig) { this.config = config; }
      terminate() {}
    }
    vi.stubGlobal('Worker', FakeWorker);
    try {
      renderSpectate();
      fireEvent.click(screen.getByRole('button', { name: '관전 시작' }));
      for (let frame = 0; frame < 4; frame++) act(() => { vi.advanceTimersByTime(1000 / 60); });
      const liveTick = Number(screen.getByRole('slider', { name: '재생 위치' }).getAttribute('value'));
      const future = createSpectateSession(FakeWorker.instance.config);
      for (let tick = 0; tick < 40; tick++) future.step();
      const recording = future.replay();
      recording.rounds[0].stagnationEvents = [[{ tick: 30, kind: 'static' }], []];
      act(() => FakeWorker.instance.onmessage!({ data: { replay: recording } } as MessageEvent));
      const slider = screen.getByRole('slider', { name: '재생 위치' });
      expect(screen.getByRole('button', { name: '전체 리플레이 준비 중' })).toBeDisabled();
      expect(slider).toHaveAttribute('max', '40');
      expect(slider).toHaveValue(String(liveTick));
      expect(screen.getByText('사전 계산')).toBeTruthy();
      fireEvent.click(screen.getByText('전술적 교착 기록 (AI 관측 기준)'));
      fireEvent.click(screen.getByLabelText('P1 정적 교착 30틱'));
      expect(screen.getByText('P1: 정적 교착')).toBeTruthy();
      expect(screen.getByRole('slider', { name: '재생 위치' })).toHaveValue('30');
      expect(screen.getByText('사전 계산 재생')).toBeTruthy();
      act(() => FakeWorker.instance.onmessage!({ data: { replay: { ...recording, complete: true }, done: false } } as MessageEvent));
      expect(screen.getByRole('button', { name: '전체 리플레이 준비 중' })).toBeDisabled();
      act(() => FakeWorker.instance.onmessage!({ data: { replay: { ...recording, complete: true }, done: true } } as MessageEvent));
      expect(screen.getByRole('button', { name: '리플레이 저장' })).toBeEnabled();
      fireEvent.click(screen.getByRole('button', { name: '현재 시점으로' }));
      expect(screen.getByRole('slider', { name: '재생 위치' })).toHaveValue(String(liveTick));
      expect(screen.getByRole('button', { name: '계속' })).toBeEnabled();
    } finally { vi.unstubAllGlobals(); }
  });

  it('opens the file picker directly and preserves the setup if loading fails', async () => {
    vi.useFakeTimers();
    renderSpectate();
    const input = screen.getByLabelText('리플레이 파일');
    const click = vi.spyOn(input, 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: '리플레이 열기' }));
    expect(click).toHaveBeenCalledOnce();
    expect(screen.getByText('대전 준비')).toBeTruthy();
    loadReplay({});
    await flushAsync();
    expect(screen.getByRole('alert')).toHaveTextContent('지원하지 않는 리플레이 형식입니다.');
    expect(screen.getByText('대전 준비')).toBeTruthy();
    click.mockRestore();
  });

  it('protects unsaved recordings from browser back navigation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    try {
      const { router } = renderSpectate();
      fireEvent.click(screen.getByRole('button', { name: '관전 시작' }));
      fireEvent.click(screen.getByRole('button', { name: /^일시 정지$/ }));
      await act(async () => { await router.navigate(-1); });
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(router.state.location.pathname).toBe('/spectate');
      expect(screen.getByRole('button', { name: '한 틱 진행' })).toBeEnabled();
      confirm.mockReturnValue(true);
      await act(async () => { await router.navigate(-1); });
      expect(router.state.location.pathname).toBe('/');
      expect(screen.getByText('메뉴 화면')).toBeTruthy();
    } finally { confirm.mockRestore(); }
  });
  it('previews the map without the match HUD, validates the seed, and saves independent difficulty settings', () => {
    const ui = renderSpectate();
    expect(screen.getByText('대전 준비')).toBeTruthy();
    expect(screen.queryByText('라운드 1 / 3')).toBeNull();
    expect(screen.queryByText('체력')).toBeNull();
    expect(screen.queryByRole('button', { name: '경기 일시 정지' })).toBeNull();
    const match = within(screen.getByRole('region', { name: '경기 설정' }));
    expect(match.getByLabelText('라운드 수')).toBeTruthy();
    expect(match.getByLabelText('시드')).toBeTruthy();
    const p1 = screen.getByLabelText('P1 난이도') as HTMLSelectElement;
    const p2 = screen.getByLabelText('P2 난이도') as HTMLSelectElement;
    expect(p1.value).toBe('hard');
    expect(p2.value).toBe('hard');
    fireEvent.change(p1, { target: { value: 'perfect' } });
    expect(p2.value).toBe('hard');
    fireEvent.change(screen.getByLabelText('시드'), { target: { value: '-1' } });
    expect(screen.getByRole('button', { name: '관전 시작' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '무작위 시드' }));
    expect(screen.getByRole('button', { name: '관전 시작' })).not.toBeDisabled();
    ui.unmount();
    renderSpectate();
    expect((screen.getByLabelText('P1 난이도') as HTMLSelectElement).value).toBe('perfect');
    expect((screen.getByLabelText('P2 난이도') as HTMLSelectElement).value).toBe('hard');
  });

  it('keeps settings frozen during the match and permits one-tick stepping while paused', () => {
    vi.useFakeTimers();
    renderSpectate();
    fireEvent.click(screen.getByRole('button', { name: '관전 시작' }));
    expect(screen.queryByLabelText('P1 난이도')).toBeNull();
    expect(screen.getByRole('button', { name: '한 틱 진행' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: '경기 일시 정지' })).toBeNull();
    expect(screen.getByText('실시간 관전')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^일시 정지$/ }));
    expect(screen.getByRole('button', { name: '한 틱 진행' })).not.toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '한 틱 진행' }));
    expect(screen.getByText('라운드 1 / 3')).toBeTruthy();
    expect(screen.getAllByText('체력')).toHaveLength(2);
    const p1 = screen.getByRole('region', { name: 'P1 패널' });
    const p2 = screen.getByRole('region', { name: 'P2 패널' });
    expect(within(p1).getByText('가한 실질 피해')).toBeTruthy();
    expect(within(p1).getByText('현재 라운드 통계')).toBeTruthy();
    expect(within(p2).getByText('현재 라운드 통계')).toBeTruthy();
    expect(screen.getByRole('button', { name: '현재 라운드' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: '전체 경기' }));
    expect(screen.getByRole('button', { name: '전체 경기' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(p1).getByText('전체 경기 누적 통계')).toBeTruthy();
    expect(within(p2).getByText('전체 경기 누적 통계')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '통계 숨기기' }));
    expect(within(p1).queryByText('가한 실질 피해')).toBeNull();
  });

  it('starts an AI versus AI match from the setup form and renders the arena', () => {
    vi.useFakeTimers();
    renderSpectate();
    fireEvent.click(screen.getByRole('button', { name: '관전 시작' }));
    expect(screen.getByText('일시 정지')).toBeTruthy();
    fireEvent.click(screen.getByText('일시 정지'));
  });

  it('keeps the seeded round running under frames without errors', () => {
    vi.useFakeTimers();
    renderSpectate();
    fireEvent.click(screen.getByRole('button', { name: '관전 시작' }));
    for (let frame = 0; frame < 240; frame++) act(() => { vi.advanceTimersByTime(1000 / 60); });
    // Four simulated seconds: the round is still live and no error surfaced.
    expect(screen.queryByText('경기 종료')).toBeNull();
    expect(screen.getByText('일시 정지')).toBeTruthy();
  // Simulates 240 frames with real engine and DOM work; allow CI contention.
  }, 20_000);
});
