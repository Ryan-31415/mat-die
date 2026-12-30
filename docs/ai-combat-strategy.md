# 작업 묶음 D의 전투 전략

비교 기준은 PR #39 병합 커밋 `7dcdad4`다. 전략 판단은 기존 관측을 읽고 체력 손익, 시간 초과 판정, 공격 준비 및 도달 시간, 회복 필요를 비교한다. 현재 전략의 유지에는 작은 점수 여유를 둔다. 기존 마무리 기회, 위협 회피, 발판 이동과 전술 실패 대응은 각자의 실행 경로에서 처리한다.

## 판단 및 엔진 연결

- 전략은 체력 비율로 시간 초과 결과를 계산하고 절대 체력과 실효 피해로 위험을 판단한다. 무제한 경기는 명시적인 시간 제한 정보를 사용한다.
- 교전 거리에는 현재 체력, 역전 필요, 상대 제약 만료와 자신의 공격 준비를 반영한다. 이동 평가에서 예상 명중과 피해를 사용해 점프·플랫폼 하강의 비용을 조정한다.
- 스킬과 궁극기의 비교는 기존 궤적·방향·안전 검사를 거친 후보에 적용한다. 다음 능력까지의 마나 회복 시간에는 스킬의 쿨다운을 반영한다. 방패 유지, 충전, 코일 생존 및 긴급 탈출을 보호한다.
- 해커 궁극기는 실제 영향을 받는 공격의 피해 감소와 현재 움직임과 위험 영역에 따른 조작 반전 이득을 따로 기록한다.
- 경기 엔진은 양측에 같은 라운드 시작 시점의 공개 점수와 완료 라운드 수를 전달한다. 최종 라운드의 무승부 가치에는 실제 경기 종료 판정을 재사용한다. 기존 단독 라운드는 선택적 경기 정보 없이 실행할 수 있다.
- C의 일반안 및 대안 비교와 교착 V1 집계를 공유한다. 진단에서 `goal`과 `combat`의 전략·능력 평가 근거를 볼 수 있다.

## 검증 방법

기준판의 `src`를 의존성이 해석되는 경로에 풀어 둔다. 기준 및 후보 번들은 같은 실행기와 엔진 규칙을 사용한다. 각 출력 경로는 새 디렉터리를 사용한다.

```bash
mkdir -p node_modules/.cache/mat-die-c benchmark-results
git archive 7dcdad4 src | tar -x -C node_modules/.cache/mat-die-c
node src/engine/ai-tactical-benchmark.mjs --baseline node_modules/.cache/mat-die-c --seed 28473651 --skip-cost --out benchmark-results/d-screen
node src/engine/ai-tactical-benchmark.mjs --baseline node_modules/.cache/mat-die-c --full --seed 184739121 --out benchmark-results/d-final-a
node src/engine/ai-tactical-benchmark.mjs --baseline node_modules/.cache/mat-die-c --full --seed 324916087 --out benchmark-results/d-final-b
node src/engine/ai-tactical-benchmark.mjs --baseline node_modules/.cache/mat-die-c --match-rounds 3 --seed 41351807 --skip-cost --out benchmark-results/d-match-three
node src/engine/ai-tactical-benchmark.mjs --baseline node_modules/.cache/mat-die-c --match-rounds 5 --seed 81046391 --skip-cost --out benchmark-results/d-match-five
```

단일 라운드에서는 V1 전체·비전략적·미확정 포함 교착률, 시간 초과율, 경기별 최장 교착 p95의 짝지은 차이와 단측 95% 상한을 확인한다. 비율은 0~1 단위이고 지속 시간은 ms 단위다. 캐릭터·맵별 값은 원인 조사에 사용한다. 전체 경기 일정은 설정별 500경기이며 최종 승자와 라운드 결과를 기록한다.

교전 목표는 비미러 53%, 미러 52%다. 최소 채택 기준은 각각 51.5%, 51%와 짝지은 개선량의 단측 95% 하한이 0을 초과하는 것이다. 평균 판단 비용은 C 대비 +10%, p95는 +15%를 상한으로 사용한다.

| 교착 회귀 지표 | 점추정 상한 | 단측 95% 상한 |
|---|---:|---:|
| 전체 교착률 | +0.5%p | +1.5%p |
| 비전략적 교착률 | +0.3%p | +1.0%p |
| 비전략적·미확정 합산 | +0.5%p | +1.5%p |
| 시간 초과율 | +0.5%p | +1.5%p |
| 경기별 최장 전체 교착 p95 | +1.0초 | +2.0초 |
| 경기별 최장 비전략적 교착 p95 | +0.5초 | +1.5초 |

각 기준을 독립적으로 적용한다. 초기 선별은 개선 방향을 찾는 용도이며 채택에는 독립 표본과 비용 검증이 필요하다.

## 회귀 검증과 대조 방법

7dcdad4의 AI를 기준으로 사용한다. 실행기의 기존 그룹 이름 중 B-B는 기준 C끼리, C-C는 후보 D끼리의 경기다. 비미러에서는 동일 좌석의 기준 경기와 비교하고, 미러에서는 좌석과 난수 시드 배정을 모두 교환한다. 시작 시드가 다른 결과를 결합할 때는 시작 시드와 블록 번호를 함께 키로 사용한다. 개별 실행의 신뢰구간을 평균하지 않는다.

개발 대조에서는 다음 명령으로 일정을 점검할 수 있다. 실제 실행 시에는 새 출력 경로를 지정하고 `--dry-run`을 뺀다.

```bash
node src/engine/ai-tactical-benchmark.mjs --baseline node_modules/.cache/mat-die-c --development 640 --seed 52087311 --skip-cost --out benchmark-results/d-640 --dry-run
node src/engine/ai-tactical-benchmark.mjs --baseline node_modules/.cache/mat-die-c --development 1200 --seed 66352027 --skip-cost --out benchmark-results/d-1200 --dry-run
```

640경기 일정에서는 맵마다 미러 8개와 비미러 8개를 배정하고 누락되는 캐릭터를 순환한다. 1,200경기에서는 맵마다 미러 10개와 비미러 20개를 배정한다. 두 일정 모두 블록당 8경기다. 개발 단계에서 점수율 하락 3%p 초과, 비전략적 교착률 증가 2%p 초과, 전체 교착률 또는 시간 초과율 증가 3%p 초과 시 확대 검증을 중지하고 원인을 조사한다. 원인군은 닌자, 해커, 로켓티어·궁수로 구분하고 각 400경기와 상세 재생 20개를 상한으로 둔다.

### 판단 근거와 관전 테스트

- 전술 진단의 `ability-value`는 순가치, 마나 기회비용, 보호 대상과 제안한 행동을 기록한다. 실제 사용 여부는 입력 지연과 실행 검사를 거친 엔진 기록으로 확인한다.
- `behavior.recovery`는 실패 유형으로 진입한 횟수와 실제 적용된 기동을 구별한다. 동일한 적용 시각의 기동은 한 번만 센다. 종료 시 미완료 기동은 적용 건수에 남는다. 이 지표는 상대 피해 원인 판정이나 외부 V1 교착률을 대체하지 않는다.
- `legacy-c.json`은 7dcdad4에서 Node 22.24.0으로 생성한 스키마 2 입력 기록이다. defaultConfig에서 기본 맵, 1라운드, 얼음 마법사 대 해커, 시드 152023400, 중립 성격을 사용했다. 두 비활성 기록은 양측 stagnationEnabled가 false이고 P1은 각각 expert와 perfect다. 활성 기록은 양측 perfect, 기본 전술 대응이다. 정책 변경을 이유로 기존 입력을 갱신하지 않는다.
- 같은 시드에서 새 정책을 직접 실행해 교착 대응과 리플레이를 확인한다. 양쪽 모두 교착이 없는 경우 시간과 최장 구간 모두 0이어야 한다. 완전 대 완전의 전술 대응은 off 대비 악화가 없어야 한다. 별도 시드 731의 얼음 마법사 대 마법사는 입력이 적용된 공격 재검토와 세 가지 교착 지표의 엄격한 개선을 요구한다.
