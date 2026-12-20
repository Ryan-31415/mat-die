import { useState } from 'react';
import { loadModels, type Condition } from '@/hooks/ai/ml/network';
import { Button } from '@/components/ui/button';
import { selection } from './experiment';

const names = { rules: '기존 규칙', shadow: '예측만 기록', timing: '상대 행동 예측', strategy: '전략 선택', both: '두 모델 결합' };
export function ExperimentSettings() {
  const [condition, setCondition] = useState(selection.condition);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(selection.models);
  const [reading, setReading] = useState(false);
  const choose = (value: Condition) => { selection.condition = value; setCondition(value); };
  const clear = () => { selection.models = {}; setLoaded(selection.models); choose('rules'); setError(''); };
  const load = async (file: File) => {
    clear();
    setReading(true);
    try {
      if (file.size > 512 * 1024) throw new Error('size');
      const data = loadModels(JSON.parse(await file.text()));
      if (!data) throw new Error('incompatible');
      selection.models = data; setLoaded(data);
    } catch {
      setError('모델 형식이나 버전이 맞지 않아 기존 규칙을 사용합니다.');
    } finally { setReading(false); }
  };
  return <section className="space-y-2 border-t pt-4" aria-label="개발용 AI 실험">
    <label className="flex items-center justify-between gap-2 text-base font-medium" htmlFor="ai-experiment">
      1인 전투 AI 실험
      <select id="ai-experiment" className="rounded-md border bg-background p-1.5 text-sm" value={condition}
        onChange={e => choose(e.target.value as Condition)}>
        {(Object.keys(names) as Condition[]).map(key => <option key={key} value={key}
          disabled={key === 'both' ? !(loaded.timing && loaded.strategy) :
            key === 'shadow' ? !loaded.timing : key !== 'rules' && !loaded[key]}>{names[key]}</option>)}
      </select>
    </label>
    <div className="flex items-center gap-2">
      <input type="file" disabled={reading} aria-label="학습 모델 파일" accept=".json,application/json" className="w-full min-w-0 text-xs file:mr-2 file:rounded file:border-0 file:bg-secondary file:p-2 file:text-foreground"
        onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void load(file); }} />
      {(loaded.timing || loaded.strategy) && <Button size="sm" variant="ghost" onClick={clear}>모델 해제</Button>}
    </div>
    <p className="text-xs text-muted-foreground">
      {condition === 'shadow' ? '기록을 켜면 기존 조작을 유지하고 예측을 함께 저장합니다.' :
        '개발용 모델 파일은 이 창에서만 사용하며 새로 열면 기존 규칙으로 돌아갑니다.'}
    </p>
    {(loaded.timing || loaded.strategy) && <p className="break-all text-xs">{[loaded.timing?.name, loaded.strategy?.name].filter(Boolean).join(" · ")}</p>}
    {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
  </section>;
}
