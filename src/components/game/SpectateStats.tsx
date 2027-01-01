import type { Stats } from '@/engine/spectate/stats';

const basic: [string, string][] = [
  ['damage', '가한 실질 피해'], ['received', '받은 피해'], ['dps', '초당 가한 피해'],
  ['healing', '회복량'], ['environment', '환경 피해'], ['attempts', '공격 판정 수'],
  ['hits', '명중 판정 수'], ['accuracy', '판정 명중률'], ['attack', '평타 사용'],
  ['skill', '스킬 사용'], ['ultimate', '궁극기 사용'], ['mitigated', '피해 경감량'],
];
const outcomes: Record<string, string> = {
  hit: '명중', miss_simple: '단순 빗나감', miss_natural_dodge: '자연 회피',
  dodged_active: '능동 회피', dodged_passive: '회피 충전', invulnerable: '무적',
  blocked_shield: '방패 방어', reflected_shield: '방패 반사', reflected_katana: '카타나 반사', censored: '미확정',
};
const deliveries: Record<string, string> = { melee: '근접', single: '단발', shotgun: '다중 투사체', piercing: '관통', sustained: '지속', control: '제어' };
const actions: Record<string, string> = { attack: '평타', skill: '스킬', ultimate: '궁극기', defense: '방어' };
export default function SpectateStats({ stats }: { stats: Stats }) {
  const value = (key: string) => {
    if (key === 'accuracy') return stats.attempts ? (100 * stats.hits / stats.attempts).toFixed(1) + '%' : '—';
    if (key === 'dps') return stats.seconds ? (stats.damage / stats.seconds).toFixed(2) : '—';
    if ((key === 'decisions' || key === 'observations' || key.startsWith('stagnation.')) && stats[key] === undefined) return '—';
    const v = stats[key] ?? 0;
    return Number.isInteger(v) ? String(v) : v.toFixed(2);
  };
  const rows = (entries: [string, string][]) => <dl className="space-y-1 text-xs">
    {entries.map(([key, label]) => <div key={key} className="flex justify-between gap-2">
      <dt className="text-muted-foreground break-words">{label}</dt><dd className="font-mono tabular-nums shrink-0">{value(key)}</dd>
    </div>)}
  </dl>;
  return <div className="space-y-3">
    {rows(basic.slice(0, 3))}
    <details className="border-t pt-2"><summary className="cursor-pointer text-sm font-semibold">상세 통계</summary>
      {rows(basic.slice(3))}
      <div className="mt-2 space-y-3">
        {rows([['decisions', 'AI 판단'], ['observations', 'AI 관측'], ['buffDamage', '버프 중 피해'], ['cloneSeconds', '분신 활성 시간(초)']])}
        {stats['stagnation.count'] !== undefined && <>
          <h4 className="text-xs font-semibold">전술적 교착 (AI 관측 기준)</h4>
          {rows([['stagnation.count', '발생 횟수'], ['stagnation.seconds', '누적 시간(초)'],
            ['stagnation.longestSeconds', '최대 지속(초)'], ['stagnation.staticSeconds', '정적 교착(초)'],
            ['stagnation.dynamicSeconds', '동적 교착(초)'], ['stagnation.strategicSeconds', '전략적 대기(초)'],
            ['stagnation.attempts', '해소 의도 선택'], ['stagnation.resolved', '의도 선택 후 교전 재개']])}
          {stats['stagnation.appliedAttempts'] !== undefined && rows([['stagnation.appliedAttempts', '해소 입력 적용'],
            ['stagnation.appliedResolved', '입력 적용 후 교전 재개']])}
        </>}
        <h4 className="text-xs font-semibold">행동 단위 피해 및 명중</h4>
        {rows(Object.entries(actions).flatMap(([k, name]) => [['action.' + k + '.damage', name + ' 피해'], ['action.' + k + '.hits', name + ' 명중 행동']] as [string, string][]))}
        <h4 className="text-xs font-semibold">발사한 공격의 결과</h4>
        {rows(Object.entries(outcomes).map(([k, label]) => ['outcome.' + k, label]))}
        {Object.entries(deliveries).map(([k, label]) => <details key={k}><summary className="text-xs cursor-pointer">{label}</summary>
          {rows([['delivery.' + k + '.emitted', '생성'], ['delivery.' + k + '.finished', '종료'], ...Object.entries(outcomes).map(([o, name]) => ['delivery.' + k + '.' + o, name] as [string, string])])}
        </details>)}
        {rows(Object.keys(stats).filter(k => /^(status|ability|clone|damageKind|damageOrigin)\./.test(k)).map(k => [k, k]))}
      </div>
    </details>
  </div>;
}
