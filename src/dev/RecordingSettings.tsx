import { useEffect, useState, useSyncExternalStore } from 'react';
import { Circle, Download, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { CHARACTERS } from '@/types/game';
import { recordingStatus, subscribeRecording, toggleRecording } from './recorder';
import { listMatches, exportMatches, removeMatch, MAX_RECORD_MIB, type Summary } from './storage';

export function RecordingIndicator() {
  const { enabled, error } = useSyncExternalStore(subscribeRecording, recordingStatus);
  if (!enabled && !error) return null;
  return <div role="status" className="pointer-events-none fixed left-3 top-3 z-40 flex items-center gap-2 rounded bg-background/95 px-3 py-1.5 text-xs">
    <Circle className="h-2 w-2 fill-destructive text-destructive" />{error || '학습용 기록 중'}
  </div>;
}

export function RecordingSettings() {
  const { enabled, pending, error, saved } = useSyncExternalStore(subscribeRecording, recordingStatus);
  const [matches, setMatches] = useState<Summary[]>([]);
  const [selected, select] = useState<string[]>([]);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    listMatches().then(rows => { if (active) setMatches(rows); }, () => {
      if (active) setProblem('기기 저장소를 열 수 없습니다.');
    });
    return () => { active = false; };
  }, [saved]);
  const run = async (remove: boolean) => {
    if (!selected.length || busy || pending) return;
    if (remove && !window.confirm('선택한 ' + selected.length + '경기의 기기 기록을 삭제할까요? 복구할 수 없습니다.')) return;
    setBusy(true); setProblem('');
    try {
      if (remove) {
        for (const id of selected) await removeMatch(id);
        select([]);
        setMatches(await listMatches());
      } else await exportMatches(selected);
    } catch { setProblem('기록을 처리할 수 없습니다. 기기 저장소를 확인하세요.'); }
    finally { setBusy(false); }
  };
  const total = matches.reduce((n, m) => n + m.bytes, 0);
  return <section className="space-y-3 border-t pt-4" aria-label="개발용 대전 기록">
    <div className="flex items-center justify-between">
      <label className="text-base font-medium" htmlFor="training-records">학습용 대전 기록</label>
      <Switch id="training-records" checked={enabled} onCheckedChange={toggleRecording} disabled={busy} />
    </div>
    <p className="text-xs leading-relaxed text-muted-foreground">
      켜면 1인 전투와 2인 대전을 이 기기에 자동 저장합니다. 전송되지 않으며 게임을 다시 열면 꺼집니다.
    </p>
    {(error || problem) && <p className="text-sm text-destructive" role="alert">{error || problem}</p>}
    <div className="flex justify-between text-sm">
      <span>{matches.length}경기 · {total < 1024 ** 2 ? (total / 1024).toFixed(1) + ' KiB' :
        (total / 1024 ** 2).toFixed(1) + ' MiB'} / {MAX_RECORD_MIB} MiB {pending > 0 && '· 저장 중'}</span>
      {!!matches.length && <button type="button" className="text-primary" disabled={busy} onClick={() =>
        select(selected.length === matches.length ? [] : matches.map(m => m.match))}>
        {selected.length === matches.length ? '선택 해제' : '전체 선택'}
      </button>}
    </div>
    {!!matches.length && <>
      <div className="max-h-28 space-y-1 overflow-y-auto">
        {matches.map(m => <label key={m.match} className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={selected.includes(m.match)} disabled={busy}
            onChange={e => select(e.target.checked ? [...selected, m.match] : selected.filter(id => id !== m.match))} />
          {m.mode === 'multi' ? '2인' : '1인'} · {m.characters.map(c => CHARACTERS[c].nameKo).join(' / ')}
          {m.end !== 'match' && ' · 미완료'} <span className="ml-auto text-muted-foreground">{m.match.slice(0, 8)}</span>
        </label>)}
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={!selected.length || !!pending || busy} onClick={() => run(false)}>
          <Download className="mr-1 h-4 w-4" />선택 내보내기
        </Button>
        <Button variant="ghost" size="sm" disabled={!selected.length || !!pending || busy} onClick={() => run(true)}>
          <Trash2 className="mr-1 h-4 w-4" />삭제
        </Button>
      </div>
    </>}
  </section>;
}
