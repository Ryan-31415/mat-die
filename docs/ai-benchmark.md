# AI 벤치마크

[공통 전투 가치 평가의 진단 필드와 비교 결과](ai-combat-value.md)

현재 게임 엔진과 일반 플레이와 같은 난이도 파이프라인을 사용하는 시드 기반
헤드리스 AI 평가다. 별도의 물리 엔진이나 게임 코드 패치가 필요 없다. Node
워커 스레드가 독립적인 라운드를 실행한다. 실행기는 `src/engine/ai-benchmark/`
아래 모듈로 구성된다. `schedule`(프리셋·작업 생성), `bundle`(엔진·AI 버전
로딩), `match`(경기 실행·리플레이 기록), `pool`(워커 풀), `aggregate`(집계·통계),
`report`(출력), `behavior`(AI 행동 카운터), `replay`(재시뮬). `ai-benchmark.mjs`는
진입점이며 이전 버전과 같은 이름으로 함수를 재노출한다.

## 사용법

npm lockfile 기준 `npm ci`로 의존성을 설치하고 Vite가 지원하는 Node.js를
사용한다.

```sh
npm run bench:ai -- --help
npm run bench:ai -- --preset smoke
npm run bench:ai -- --preset quick --workers 8
npm run bench:ai -- --preset extended --dry-run
npm run bench:ai -- --difficulties hard,perfect --characters gladiator --maps default --seeds 3 --seconds 30 --workers 1 --profile-ai
npm run bench:ai -- --preset full --workers 8
npm run bench:ai -- --preset quick --seconds unlimited
npm run bench:ai -- --preset quick --seconds 0 --max-ticks 36000
npm run bench:ai -- --difficulties hard,perfect --characters scientist,rocketeer --maps default,volcano --seeds 5 --workers 4 --out benchmark-results/scientist
npm run test:bench:ai
```

| 프리셋 | 난이도 | 캐릭터 | 맵 | 시드 | 초 | 현재 로스터 기준 경기 수 |
| --- | --- | --- | --- | --- | --- | --- |
| smoke | easy, perfect | gladiator, archer | default | 1 | 3 | 20 |
| quick | 전체 | 전체 | default | 1 | 60 | 2,550 |
| standard | 전체 | 전체 | 전체 | 1 | 60 | 12,750 |
| extended | 전체 | 전체 | 전체 | 3 | 60 | 38,250 |
| full | 전체 | 전체 | 전체 | 10 | 60 | 127,500 |
| balance-quick | 전체 | 전체 | 전체 | 1 | 60 | 2,250 |
| balance | 전체 | 전체 | 전체 | 2 | 60 | 4,500 |
| balance-deep | 전체 | 전체 | 전체 | 5 | 60 | 11,250 |
| versus | 전체 | 전체 | 전체 | 3 | 60 | 3,000 |
| versus-deep | 전체 | 전체 | 전체 | 10 | 60 | 10,000 |

프리셋의 전체 ID 목록은 현재 소스에서 읽으므로 경기 수는 로스터 변화에 따라
달라진다. `--difficulties`, `--characters`, `--maps`(쉼표 구분), `--seeds`
(반복 수), `--seed`(32비트 마스터 시드), `--seconds`, `--workers`, `--out`으로
기본값을 덮어쓴다. 기본 프리셋은 quick이고 기본 워커 수는 CPU 병렬도 기준
최대 8이다. `--no-diagnostics`는 처리량 측정을 위해 진단 카운터를 끈다.
`--profile-ai`는 선택적 AI 파이프라인 CPU 타이밍을 켠다. 플래그가 없으면
타이밍 계측이 전혀 없다. 지연 비교에는 같은 시드·하드웨어에서 `--workers 1`을
권장한다. 워커가 많으면 경합이 생긴다. `--seconds`는 1–600초, `0`, `unlimited`를
받는다(unlimited 두 형태 모두 엔진의 무제한 모드). 무제한 경기는 동시 KO를
포함해 KO로만 끝나며, 어느 쪽도 이길 수 없으면 끝나지 않을 수 있다. `--max-ticks N`은
무제한 라운드에서만 받으며, 그 틱에서 still 활성이면 무승부·시간 초과가 아닌
`tick_limit`(승자 null)로 기록한다. 암묵적 틱 상한은 없다. `--dry-run`은 경기를
실행하지 않고 규모만 출력한다. 실행 1회는 250,000경기로 제한되며 더 큰 실험은
다른 마스터 시드로 나눈다.

## 실험 설계

N개의 난이도/캐릭터 조합, M개 맵, S개 시드 반복에 대해 스케줄은 N(N+1)MS경기다.
각 비순서 에이전트 쌍(미러 포함)은 자리를 바꿔 두 번 경기한다. AI 시드는 에이전트
역할을 따르고, 환경 시드는 각 자리 쌍에서 고정된다.

versus 프리셋은 같은 규칙을 공유하되 각 에이전트가 자기 자신의 버전 B 상대와만
붙는다. 각 난이도·캐릭터·맵·시드 반복마다 같은 환경 시드로 다음 네 경기를
실행한다. 두 AI 시드와 버전의 결합을 좌석 교환과 독립적으로 교차시킨다.

| 경기 | P1 | P2 |
| --- | --- | --- |
| 1 | 현재 / A | 기준 / B |
| 2 | 기준 / B | 현재 / A |
| 3 | 현재 / B | 기준 / A |
| 4 | 기준 / A | 현재 / B |

경기 수는 4NMS다. `seedBlock`은 네 경기 블록 ID, `seedSwap`은 두 AI 시드의
교환 여부다. 기존 `pair`는 두 좌석 교환 경기의 고유 ID를 유지한다.
metadata의 `config.versusSeedDesign`이 `crossed-v1`이면 새 설계이며, 해당 필드가
없는 이전 결과는 두 경기 방식일 수 있다. 일반·balance 스케줄은 변경하지 않는다.

동일 코드 A/A 검증은 아래처럼 현재 체크아웃을 기준 AI로 지정한다.
동일 좌석별 시드에서 버전 라벨만 반대인 두 경기의 결과가 일치해야 하고,
완료된 A/A 블록은 두 버전의 승수·패수·무승부 수가 같아야 한다.

```sh
npm run bench:ai -- --preset versus --ai-version . --characters ninja --maps volcano --seeds 5
```

GitHub Actions에서도 후보와 동일한 커밋 SHA를 baseline_ref에 지정하면 된다.

버전 B는 `--ai-version DIR|FILE`로 지정한다. DIR은 체크아웃 디렉터리(esbuild로
AI 파이프라인만 즉시 번들), FILE은 프리즌 CommonJS AI 번들이다. 공통 엔진은
현재 소스다. 난이도 설정(프리셋 파라미터)은 공유 엔진이 만들어 두 버전에 같은
형식으로 공급되므로, 버전 간 설정 스키마가 바뀌었다면 버전 B의 판단 품질이
달라질 수 있다. 실행 전 워밍업 1경기로 월드 호환성을 검증하고, 실패하면 명확한
오류로 중단한다. 기존 좌석 페어 기반 McNemar 통계는 호환성을 위해 유지하지만,
같은 블록의 두 페어는 독립 표본이 아니므로 p값은 기술 통계로만 해석한다.
Wilson 구간도 경기 간 상관을 보정하지 않는 참고 지표다. 시드 교차는 고정적인
버전-시드 결합을 제거하지만, 제한된 시드 표본 자체의 불확실성까지 없애지는 않는다.

세 balance 프리셋은 표준 로스터·전체 난이도·전체 맵 등 나머지 기본값을 유지하고
같은 난이도에서 다른 캐릭터끼리만 대결한다. 차이는 기본 시드 수뿐이며 `--seeds`가
덮어쓴다. 캐릭터 C, 난이도 D, 맵 M, 시드 반복 S에 대해 C(C−1)DMS경기다.
`--characters`는 두 개 이상 선택한다. 기본 `balance` 프리셋은 같은 로스터와
시드로 4,500경기 스케줄을 재현한다. 병합 없이 다른 체크아웃을 벤치마크하려면
그 체크아웃의 의존성을 설치하고 `--source-root`를 가리킨다. 시드는 조건 간
의도적으로 재사용된다(페어드 실험). 새 라운드는 학습 상태를 초기화하므로
라운드 간 적응은 측정하지 않는다. 분신은 엔진의 일반 클론 AI를 따른다(현재
로스터에는 분신을 만드는 캐릭터가 없다). 시간 초과는 게임의 절대 잔여 체력
규칙을 쓴다. 엔진은 실시간 대기 없이 고정 60Hz 틱으로 진행된다.

워커는 엔진 번들을 한 번 로드하고 4경기 배치를 받는다. 부모는 고유한 경기 ID를
검증하고 스케줄 순서를 복원한다. 틱 상태가 아닌 경기 결과만 전송된다. 워커
실패는 경기를 조용히 잃는 대신 실행을 중단시킨다.

## 리플레이 (`--replay`)

`--replay`는 각 경기의 틱별 좌석 입력을 패킹해 `replays/<경기ID>.json`에
기록한다. 파일에는 맵, 캐릭터, AI·환경 시드, 시작 시각, 시간 제한, 최종 체력이
함께 들어 있어 AI 없이 `createRound`+기록 입력만으로 결정론 재생된다.
재시뮬은 `src/engine/ai-benchmark/replay.mjs`의 `resimulateMatch`와 동일한
절차를 브라우저의 AI 관전(`/spectate`)에서 **리플레이 열기**로 수행할 수 있다. matches.jsonl의 경기 행에는
`replayFile` 참조만 남는다. 기록은 옵트인이므로 대량 실행의 출력 크기와
속도에는 영향이 없다. versus 실행에서 기록된 좌석 입력은 주 플레이어의 것이며,
버전별 클론 컨트롤러 상태는 재시뮬에 포함되지 않는다(현재 로스터에는 클론이
없다).

### 경기 종료 후 리플레이 생성

기록 없이 실행한 스키마 5 벤치마크에서도 특정 경기만 다시 실행하여
리플레이를 생성할 수 있다. 전체 결과 폴더의 metadata.json과 matches.jsonl이
필요하며 경기 ID는 matches.jsonl의 id 필드(0부터 시작)다.

```sh
npm run bench:replay -- --from benchmark-results/example --match-id 3141
npm run bench:replay -- --from benchmark-results/example --match-id 3141 --source-root ../original-checkout --out replay-3141.json
npm run bench:replay -- --from benchmark-results/versus --match-id 0 --ai-version ../baseline
```

기본 출력은 원래 결과 폴더의 replays/<경기ID>.json이다. 기존 파일은
덮어쓰지 않으며 --out으로 별도 파일을 선택할 수 있다. 원본 엔진 번들 해시가
일치해야 하고 versus는 원래 상대 AI 체크아웃 또는 프리즌 번들을 명시하여
해시를 검증해야 한다. 재실행 후 승자, 종료 유형, 틱 수, 양측 최종 체력을
원본과 비교하고, 기록된 입력만으로 다시 재생한 결과까지 일치할 때 저장한다.
이는 전체 틱 상태가 동일했음을 증명하는 것은 아니다. 번들 경로, 의존성,
빌드 버전 등의 차이로 해시가 달라질 수 있으며 원본 코드나 번들을
자동으로 복구하지는 않는다. 이전 스키마는 지원하지 않는다.

## AI 관전

`/spectate` 경로(메인 메뉴의 'AI 관전')는 같은 난이도 파이프라인을 양쪽에
주입해 실시간 대전을 관전한다. 캐릭터·난이도·맵·시드를 고를 수 있고 같은 시드는
같은 경기를 재현한다. 재생 제어(일시 정지/계속)와 종료 오버레이를 제공한다.

관전 중 타임라인을 드래그하면 목표 시간과 틱을 미리 볼 수 있으며 놓으면 해당 위치로 이동한다.
탐색 중에는 이전 장면이 유지되고, 일시 정지 상태에서 한 틱씩 앞뒤로 이동할 수 있다.
배속 메뉴는 목표 배속과 최근 실제 배속을 구분한다. 관전 화면의 단축키 메뉴에서 재생,
탐색, 배속, 통계와 전체 화면 조작을 확인할 수 있다. 리플레이의 현재 통계는 재생한
전투 상태를 기준으로 하며 AI 판단 정보가 기록되지 않은 경우 별도로 표시한다.

## 출력

기본 출력 폴더는 benchmark-results/<타임스탬프>다. 기존 출력 폴더는 절대
덮어쓰지 않는다. 파일:

- matches.jsonl: 좌석, AI 시드, 결과, 틱 수, 시뮬 시간, 체력, 체력 비율, 마나,
  판단/관측 카운터와 기본으로 포함되는 행동, 분신, 근접 기하, 피해 귀속 진단.
  `--profile-ai`를 쓰면 플레이어에 `aiTiming` 페이즈 표본이 추가된다. 각
  플레이어는 `behavior`(무입력률, 목표·전략 변경, 진행 정체, 실패 점프)와
  `attackDeliveries`를 포함한다.
- matches.csv: 경기 행과 스칼라 플레이어 지표(중첩 진단의 수치 잎 포함,
  예: `p1_actions_attack_uses`, `p1_attackDeliveries_shotgun_outcomes_hit`).
- summary.csv / summary.json: 난이도, 난이도 간, 난이도/캐릭터, 난이도/맵,
  순서 난이도 쌍별 플레이어 관점 집계. 캐릭터·맵 그룹은 같은 난이도 상대를
  제외한다. balance 프리셋은 `balanceCharacter`, `balanceMatchup` 행을, versus
  프리셋은 `versusCharacter`, `versusVersion`, `versusMap` 행을 추가로 내보낸다.
  캐릭터·맵별 집계는 현재 AI 관점이며, `versusVersion`은 두 버전을 각각 집계한다.
  승률·득점률에 Wilson 95% 신뢰구간(`winRateCI`, `scoreRateCI`)이 포함된다.
  versus 실행의 metadata에는 좌석 페어 McNemar 통계(`versusSeats`), 교차 설계의
  블록 수(`versusSeedBlocks`) 및 시드 인덱스·교환 여부별 승패/무승부/미완료
  경기 수(`versusSeedAssignments`)가 기록된다.
- replays/: `--replay` 실행 시 경기별 입력 로그.
- metadata.json: 스키마 버전(현재 5), 소스 커밋과 dirty 상태, AI 버전 해시
  (`aiVersionSha256`, `aiVersionName`), 전체 AI 설정, 실험 설정, 실행 환경,
  총 틱과 처리량. 마지막에 기록되며 없으면 실행이 불완전하다.

스키마 버전 5는 공격 전달 유형·결과 원장·특수 능력·행동 카운터와 통계 필드를
추가하고 기존 필드를 모두 유지한다. 스키마 버전 4는 선택적 내부 판단 타이밍을
추가했다. 스키마 버전 3은 선택적 `aiTiming`과 그룹화된 AI 타이밍 지표를 추가했다.
버전 2의 모든 필드는 유지된다. 버전 2는 `unfinished`, `completedGames`,
`koGames`, `timeoutGames`, `koWins`, `timeoutWins`, 평균 체력 비율, 마나,
시뮬 지속시간을 요약에 추가했다. 진단 수치 잎은 모든 요약 그룹에서 합산된다.
활동/체력 지표의 합과 평균은 상한이 걸린 라운드의 관측 부분을 포함하므로,
상한이 걸린 라운드가 있으면 완주 라운드 평균으로 해석하지 않는다. 승률은
무승부를 승리에서 제외하지만 분모에 포함하고, 득점률은 무승부에 0.5점을 준다.
둘 다 미완료 라운드를 제외하며 완료 경기가 없으면 null이다. hitsPerAttempt는
엔진 진단 비율(1 초과 가능)이지 확률이 아니다. 진단을 끄면 diagnosticGames가 0이
되고 레거시 집계 진단 합은 자리표시자이며 새 진단 필드는 생략된다. 경기별
elapsedMs는 벽시계 시간이고 경합을 포함한다. 처리량은 FPS가 아니다.

### 공격 전달 유형과 결과 원장

발사된 각 공격 엔티티(투사체·근접 판정·피해 영역)는 전달 유형으로 분류되고
소멸 시 하나의 결과로 확정된다. 전달 유형:

- `melee`: 근접 판정(검투사·닌자·사신 기본 공격 등).
- `single`: 단일 직격 투사체(화살, 파이어볼, 로켓, 눈덩이, 유성 등).
- `shotgun`: 행동당 다중 산탄(사냥꾼 탄환, 슈퍼 탄환, 대형 눈덩이 열).
- `piercing`: 관통 투사체(박쥐; 대형 눈덩이는 shotgun으로 집계되고 pierces
  플래그가 참).
- `sustained`: 지속 피해 원(독성 지대·화염 영역·눈보라·테슬라 코일) 또는
  지속 피해 상태를 부여하는 투사체(플라스크, 대형 파이어볼, 눈보라 돌, 독화살).
  투사체와 그것이 만든 영역은 각각 별도 엔티티로 계수된다.
- `control`: 피해보다 상태 효과가 주 효과인 투사체(그물, 전기 구체, 해커
  미사일). 순수 시각·유틸리티 영역(전기 폭발 이펙트, 봉인 구역)은 계수하지
  않는다.

결과 분류(`outcomes`):

- `hit`: 피해를 입혔거나 상태 효과·영역 페이로드를 전달했다.
- `miss_simple` (단순 미명중): 상대와 기하학적으로 겹치지 않고 소멸(플랫폼,
  경계, 수명 만료).
- `miss_natural_dodge` (자연 회피): 접촉 없이 상대 근방(전투기 절반 이하
  간격)을 지나쳐 소멸.
- `dodged_active` (능동적 회피): 회피 창(isEvading) 동안 투사체가 관통.
- `dodged_passive` (패시브 회피): 회피 충전(dodgesRemaining)이 피격을 소모.
- `invulnerable` (무적): 무적 창(isInvulnerable) 동안 통과 또는 무효화.
- `blocked_shield` (방패 차단): 전면 방패에 막힘.
- `reflected_shield` (방패 반사): 반사 가능 투사체가 방패에 막혀 소유권 반전.
- `reflected_katana` (카타나 반사): 근접 판정이 투사체를 반사.
- `censored`: 라운드 종료까지 해결되지 않은 발사.

전달별 집계는 발사 수, 해결 수, 접촉 수, 명중 수, 원시 피해(빙결 보너스 포함,
경감 전), 실제 피해를 포함한다. 명중률은 hits/emitted, 피해 효율은
dealtDamage/emitted로 해석한다. 피해 경감은 목표 측 `damageMitigated`(경감으로
회피한 피해)와 빙결 취약 보너스 `frozenBonusDamage`로 분해된다.

### 특수 능력·상태 이상 지표

- `abilityTicks`: 소유자 측 상태 지속(ms) — 버프 궁극기, 은신, 무적, 마법사
  궁극기, 네이팜, 집중 사격, 방패, 충전.
- `statusTicks` / `statusApplications`: 피해자 측 상태(화상, 중독, 둔화,
  기절, 빙결, 표식, 해킹, 침묵)의 지속(ms)과 발생 횟수.
- `buffDamageDealt`: 버프형 궁극기가 활성인 동안 상대에게 입힌 피해(기여량).
- `cloneTicks`: 소유 분신이 살아 있는 밀리초. 분신 행동은 기존 `cloneActions`,
  `cloneDamage`와 함께 해석한다.

### AI 행동 카운터

각 컨트롤러가 난이도 런타임 메모리에서 매 틱 수집한다. 요약에는 게임당 평균이
기록된다(`mean*`):

- `idleRate`, `longestIdleTicks`: 모든 입력이 꺼진 틱 비율과 최장 연속 무입력.
- `goalChanges`, `goalRepeats`, `strategyChanges`: 목표 서명·전략 변경 수와
  이전 목표로의 되돌아감.
- `maxProgressStallMs`, `stalledDecisions`: 최근 접근 개선 없이 이어진 정체
  시간과 1.5초를 넘은 판단 수.
- `failedJumps`: 실패한 점프 누적.

자원 낭비는 행동 지표에서 읽는다. 예를 들어 마나를 소비했는데 damage/hits가 0인
스킬 사용, 과학자 과충전 자해(`actions_skill_selfDamage`), 궁극기 직후 사망은
시뮬 시간과 궁극기 사용 시점의 대조로 본다.

### AI 판단 타이밍 (`--profile-ai`)

이것은 전략 품질이나 승률 시험이 아니라 CPU 벽시계 계측이다. 정상 결정론 60Hz
시뮬은 지연되지 않는다. 타이밍 측정에는 오버헤드가 있고 GC, CPU 부하, 워커 수,
JIT 워밍업, 기계 차이의 영향을 받는다. 각 플레이어는 `step`, `perception`,
`learning`, `frame`, `decision`, `input` 페이즈별 표본 수, 총 ms, 평균, 최댓값을
기록한다. `step`과 `decision`(및 내부 페이즈)은 대략적 p50/p95/p99 상한을
`...P95UpperMs` 형식 필드로 추가로 가진다. 첫 64개 버킷의 상한은
`0.002 * 1.25^i`ms이고 하나의 오버플로 버킷이 나머지를 저장한다. 오버플로
버킷의 백분위는 null이다. 병합 가능한 원시 히스토그램은 matches.jsonl의 각
플레이어 `aiTiming`에 저장된다.

versus 실행에서 버전 B의 `stepDifficulty`가 타이밍 관찰자를 받지 않는 이전
구조라면 해당 버전의 `decision` 등 내부 페이즈는 기록되지 않을 수 있다.
`step`은 래퍼가 측정하므로 항상 유효하다.

### 내부 판단 타이밍 (`--profile-ai-internal`)

이 플래그는 `--profile-ai`를 함의하고 `decideAI` 내부에 타이밍을 추가한다.
최상위 페이즈는 `goal`, `opponentForecast`, `movementSelection`,
`combatSelection`, `combatCoupling`, `finalization`이고, 중첩 후보 페이즈는
`candidateEvaluation`, `candidateMotion`, `candidateThreat`,
`candidateProjectile`, `candidateBenefit`다. 자세한 정의와 해석 주의는
이전 버전 문서와 같다. 후보 하위 페이즈는 하나의 후보 안에서 예측 스텝의
합이며 상위 페이즈와 하위 페이즈를 더하지 않는다. 내부 페이즈는 판단 시간의
완전한 분할이 아니다.

### 피해 지표 (플레이어별)

- `receivedDamage`: 실제 잃은 체력(잔여 체력 상한).
- `damageByKind`: 전달 방식별 실제 체력 손실(direct, zone, burn, poison,
  environment, self).
- `damageByOrigin`: 소유 기준 실제 체력 손실(opponent, self, environment,
  unattributed). 합은 receivedDamage와 부동소수점 오차 내에서 같다.
- `environmentDamage`: 지형 위험 포함 실제 체력 손실.
- `environmentBurnDamage`: environmentDamage 중 용암 화상 성분.
- `environmentImpactDamage`: 이후 화상을 제외한 직접 환경 충돌 카운터.
- `cloneDamageReceived`: 소유 분신의 실제 체력 손실.
- `damageMitigated`: 피해 경감으로 방어한 피해.
- `frozenBonusDamage`: 빙결 취약 보너스로 추가로 받은 피해.
- 기존 `directDamage`, `effectiveDamage` 정의는 유지된다. directDamage는 대상
  잔여 체력으로 잘리지 않을 수 있다.

중첩 JSON 필드는 CSV와 요약 집계에서 밑줄 구분 이름으로 평탄화된다. 피해 kind와
origin은 같은 체력 손실의 두 관점이다.

## 검증과 한계

self-test는 1·2워커 출력 비교(elapsedMs 제외), 좌석 교환, 컨트롤러·전투 활동,
집계 수를 검사하고, 진단 on/off가 결과를 바꾸지 않음, 프로파일링이 결정론
결과를 보존함, 타이밍 표본 수가 AI 활동 카운터와 일치함, 리플레이 입력 로그가
실행 틱을 커버함을 확인한다. Vitest는 quick·extended·versus 프리셋의 경기 수,
versus 좌석·시드 교차와 동일 코드 A/A 결과 일치, 리플레이 재시뮬 일치(기록 입력으로 다시 시뮬해 최종 체력
비교), 출력 파일과 덮어쓰기 거부를 검사한다. 이것들은 완전한 게임 패리티나
최대 부하 속도의 증거가 아니다. 대형 실행은 결과를 내보내기까지 메모리에
유지한다. 체크포인트/재개는 없다. 프로파일링은 경기당 컴팩트 히스토그램을
저장하지만 워커 CPU 작업과 출력 크기를 늘린다. 지연 측정은 짧은 단일 워커
실행을 권장한다.


### Tactical stagnation (experimental)

C의 전술 실패 대응과 B/C 대조 실행기는 [구현 및 검증 기록](ai-tactical-failure.md)에 설명한다.

The controller tracks observation-only contact and unique approach progress, with 1.5s suspicion / 3s confirmation / 5s deep thresholds. It can try shorter reachable spacing goals without issuing forced inputs. Strategic waiting, special movement, defensive and recovery goals remain protected. Controller-side `players[].stagnation` measures perceived episodes and attempts; absent on older controllers. It is a proxy: HP changes with recent visible offensive activity are not authoritative damage attribution. A selected attempt now requires predicted progress toward the alternative goal. `resolutionAttempts` / `resolvedStagnations` count selected intentions and subsequent observed contact within 1.2s. New `appliedResolutionAttempts` / `appliedResolvedStagnations` count matching movement input emitted by the difficulty controller and contact within 1.2s of application. Older controllers do not measure the latter; missing is not zero. Neither measure proves physical displacement or causation. A full ordinary movement/combat decision is compared with the alternative before adoption: both must have predicted risk below 35 and the alternative must be within 5 risk points of the ordinary decision. Cooldown spacing and explicitly selected tactical destinations are protected. The extra counterfactual evaluation occurs only when an alternative is proposed; its CPU cost must be profiled.

With combat diagnostics enabled, `matches.jsonl` includes a separate match-level `stagnation` object. It measures time **beyond three seconds without opponent-attributed HP damage**, split by recent movement, regardless of intent (including legitimate waits). Environmental damage does not reset this clock. It is collected by the benchmark harness, never supplied to either AI. CSV uses `match_stagnation*` for these fields and `p1_stagnation*` / `p2_stagnation*` for subjective counters. Metadata contains a once-per-match aggregation. Summary rows include controller metrics only when measured. Missing values are not zero. Compare using the same harness for baseline and current versions; the objective proxy is not a direct measurement of nonproductive tactical intent.

The `AISettings.stagnationEnabled = false` internal switch disables the controller policy. Gameplay previews both plans from the same seeded RNG state and advances the real stream only for the selected plan; it is not a persisted UI setting. Compare full runs using identical seeds and diagnostics, including `versus` / `versus-deep` for version comparisons. Thresholds and performance goals remain experimental until benchmarked.

To compare self-play against the original engine with the **same objective measurement harness**, run the current benchmark program with an original checkout (and installed dependencies), then run the current engine. Example, fixed seed and identical options:

```bash
npm run bench:ai -- --preset standard --seed 152023400 --source-root ../baseline --profile-ai --out benchmark-results/stagnation-baseline
npm run bench:ai -- --preset standard --seed 152023400 --profile-ai --out benchmark-results/stagnation-current
npm run bench:ai -- --preset versus --ai-version ../baseline --seed 152023400 --profile-ai --out benchmark-results/stagnation-versus
npm run bench:ai -- --preset versus-deep --ai-version ../baseline --seed 152023400 --profile-ai --out benchmark-results/stagnation-versus-deep
```

Spectate replay schema 2 optionally includes per-round `stagnationEvents` (two seat-specific lists of observed state transitions, indexed by completed tick), and `stagnationTruncated` if the bounded event log reaches its limit. Older recordings remain playable; absence of the event log means unavailable rather than zero. Spectator statistics are observation-based, and maximum duration is aggregated by maximum, not sum.

## 선택 경기의 AI 판단 진단

`bench:replay`에 `--ticks FIRST:LAST`를 붙이면 한 경기의 지정 구간을 다시 실행하고 기존 리플레이와 `.diagnostics.json`을 함께 저장한다. 틱 번호는 1부터 시작하고 끝 틱을 포함한다. 자세한 진단은 한 번에 최대 600틱, 2 MiB이며, 상한을 넘으면 나머지 틱의 수집을 중지하고 생략 건수를 남긴다.

```powershell
npm run bench:replay -- --from benchmark-results/example --match-id 0 --ticks 1:600
```

리플레이 화면에서 경기 JSON을 연 뒤 **AI 판단 진단**에서 해당 진단 JSON을 선택한다. 저장된 틱을 선택하면 같은 경기 위치의 판단·입력·전투 이벤트가 표시된다. 파일은 생성 시 경기와 연결되므로 원래 리플레이 JSON을 그대로 사용한다. 이 경로에서 만든 리플레이는 분신 입력을 함께 저장하고, 명시한 구간의 본체 좌표·HP·마나 및 전투 이벤트를 입력 재생과 대조한다.

`goal`, `movement`, `combat`, `decision`은 AI가 사용한 관측과 실제 후보 평가의 증거다. `input`의 예약·누락·교체·적용과 `engine-keys`는 난이도를 적용한 입력을 나타낸다. `combatEvents`는 별도 엔진 기록이며 시전과 피해는 가능한 곳에서 기존 행동 ID 및 개체 ID로 이어진다. 이유가 빠진 분기나 행동 ID가 없는 후속 효과는 추가 해석이 필요하다. 기존 무피해 및 AI 교착 카운터를 그대로 사용한다. 진단의 좌석별 구간 평가는 명시적인 대기 근거·행동 제약·진전을 보고, 근거가 부족하면 `unknown`으로 남긴다. 반복 피격은 식별 가능한 공격을 기준으로 중복을 제거하며, 교환은 각자의 최대 HP 대비 상대 피해 변화량이다. 방어·회복·상태·지속 효과와 종료 시 미해결 공격은 기존 전투 원장에서 함께 확인한다.

### 동등성과 비용 검증

기준의 `src`를 Git 아카이브에서 의존성 캐시 아래로 풀고 같은 Node.js로 실행한다. 출력 파일은 새 이름을 사용한다.

```powershell
node src/engine/ai-diagnostics-check.mjs --baseline node_modules/.cache/mat-die/base --out benchmark-results/ai-diagnostics-8.json
```

실행기는 두 매치업을 좌석 교대해 비교한다. 기존 틱 비교기로 기준과 후보의 진단 비활성 상태를 대조하고, 후보에서는 전투 계측·판단 추적을 끈 경기와 켠 경기를 다시 대조한다. 계측 비용은 같은 프로세스에서 두 번 예열한 후 순서를 교대로 8번씩 측정한다. 프로파일링이 없는 본측정과 단계별 프로파일링을 분리하며, 각 경기의 시간·판단 횟수·비용 분포·캡처 바이트를 JSON에 남긴다. 결과 변동이 크면 `--pairs 16`으로 다시 측정한다. `--job ID`로 특정 조건만 반복할 수 있다. 미래의 행동 변경을 비교할 때는 기존 벤치마크의 동일 시드와 좌석 교대 일정을 사용하고 결과 지표와 경기당·시뮬레이션 초당·판단당 비용을 함께 비교한다.

### 진단 추가 후 검증 결과

Node.js 22.18.0과 Intel Core i5-13420H 환경에서 `acce361`과 작업본을 비교했다. 화산 과학자·해커와 황무지 닌자·궁수를 좌석 교대해 총 네 경기, 2,076틱을 대조했다. 기준과 후보의 진단 끔, 후보의 진단 끔과 상세 진단 켬 모두 입력·난수·경기 상태가 매 틱 일치했다. 진단 파일의 크기는 경기별로 약 0.89–1.99 MiB였다.

첫 8쌍 측정은 조건별 변동이 컸다. 다른 검사를 마친 다음 화산 조건 0을 16쌍 다시 측정했다. 단위는 프로파일러를 끈 실행의 시뮬레이션 1초당 처리 시간이다.

| 기준 버전 | 후보 진단 끔 | 후보 상세 진단 켬 |
| ---: | ---: | ---: |
| 165.8 ms | 137.1 ms | 159.2 ms |

짝별 변화율의 중앙값은 기준 대비 진단 끔 −10.3%, 후보 진단 끔 대비 켬 +19.5%였다. 기존 짝지은 비교와 같은 절사 방식으로 양쪽 세 표본씩을 제외한 범위는 각각 −39.7~+3.1%, +8.9~+27.4%였다. 진단 끔의 비용 변화와 판단 p95의 방향은 이 표본으로 확정할 수 없다. 상세 진단 켬의 처리 시간 증가는 이 조건에서 관측됐다. 206틱 전체를 기록했고 진단 파일은 약 0.89 MiB였다.

리플레이·관전·진단 및 엔진 집중 검사 41개, 1·2 워커를 대조한 40경기 벤치마크 자체 검사, 타입 검사와 빌드가 통과했다. Chrome에서 진단 파일을 불러와 240틱으로 탐색한 뒤 241틱으로 한 틱 진행했다. 저장소 전체 검사에서는 병렬 실행 중 시간 초과와 별도 로컬 작업 트리의 린트 오류가 발생했다.

### 관전 탐색 비용

Windows, Node 22.22.0, Vitest 엔진 환경에서 기본 아레나, 시드 731, 검투사와 궁수,
시간 무제한, 입력 마스크가 모두 0인 36,000틱 기록으로 측정했다. 같은 작업 트리에서
복원 지점 사용을 끄고 켜며 ABBA 순서로 시작해 각 5회 실행했다. 매번 600틱,
36,000틱, 35,999·35,998·35,997틱 순으로 이동했다. 아래는 엔진 계산 중앙값이다.

| 대상 | 처음부터 계산 | 복원 지점 사용 |
| --- | ---: | ---: |
| 600틱 | 13.1ms | 10.4ms |
| 36,000틱 | 713.2ms | 800.1ms |
| 끝에서 세 번 후진 (15회) | 663.0ms | 13.2ms |

600틱마다 현재 라운드의 상태와 예약 동작을 복제해 최대 12개를 보관한다.
첫 장거리 탐색에는 복제 비용이 들며, 남아 있는 지점보다 앞선 위치는 라운드 시작부터 계산한다.
별도 100회 연속 후진에서 0·20·100회 시점의 복원 지점은 모두 12개였고 JSON 길이는
142,970자였다. 프로세스 힙은 각각 31,036,544 / 34,282,040 / 27,664,440바이트였다.
GC 시점과 다른 객체의 영향이 있으므로 직렬화 길이와 프로세스 힙만으로 실제 보유 메모리를 확정할 수 없다.
브라우저에서는 프레임당 120틱 및 4ms 제한과 렌더링 대기 시간이 추가된다.
