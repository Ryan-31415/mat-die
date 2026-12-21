# MAT-DIE 코드 구조

브라우저와 헤드리스 실행은 각각의 입력을 같은 매치 엔진으로 전달한다. 화면은 최신 라운드 상태와 경기 결과를 받아 표시한다.

| 수정하려는 내용 | 위치 |
| --- | --- |
| 캐릭터 능력치와 한국어 설명 | [캐릭터 목록](../src/game/characters/catalog.ts) |
| 캐릭터별 스킬과 궁극기 발동 | [능력 처리기](../src/engine/round/abilities/) |
| 맵 지형, 설명, 테마 | [맵 목록](../src/game/maps/catalog.ts) |
| 맵별 환경 처리와 표현 | [환경 처리기](../src/engine/round/environment/), [맵 렌더러](../src/components/game/mapEffects/) |
| 엔진과 AI가 공유하는 투사체 발사, 충돌, 상태 효과 | [공유 규칙](../src/game/rules/) |
| 라운드 진행, 시간, 승패 | [라운드](../src/engine/round.ts), [매치](../src/engine/match.ts) |
| AI 판단, 난이도, 학습 | [AI 의사결정](../src/ai/), [AI 설정](../src/ai/settings.ts) |
| 화면 흐름과 브라우저 입력 | [화면 상태](../src/hooks/useGameState.ts), [키 설정](../src/game/controls.ts), [엔진 훅](../src/hooks/useGameEngine.ts) |

## 라운드에서 처리하는 순서

1. 예약 작업을 실행한 뒤 틱 시작 상태에서 키보드와 AI 입력을 결정한다.
2. 두 플레이어와 기존 분신을 갱신하고 새 엔티티를 모은다.
3. 투사체를 이동시킨 뒤 지형, 방어, 전투 대상과의 접촉을 판정한다. 근접 공격과 지속 영역을 그다음에 처리한다.
4. 맵 환경과 승패를 갱신한 뒤 같은 틱에서 실행할 예약 작업을 마저 처리한다.

전투 로직에서 시간은 라운드가 전달한다. 난수는 기존 스트림과 호출 순서에 맞춰 사용한다. 투사체와 근접 공격으로 누적된 코일 피해는 지속 영역 단계에서 반영한다. 동일 시드 재생에서 순서나 난수 호출이 달라지는 변경은 틱별 상태 비교로 확인한다.

React 화면에서는 `useGameMatch`에 이름이 지정된 옵션을 넘긴다. 단일 라운드 테스트와 기존 평가 실행기는 `useGameEngine`을 사용할 수 있다. AI 설정 저장은 `settingsStorage.ts`에서 처리한다. 이 모듈은 기존 저장 데이터를 읽고 v1 설정을 v2로 변환한다.

## 캐릭터와 맵을 추가하는 방법

- 캐릭터는 `CharacterType`과 캐릭터 목록에 등록한다. 목록 순서는 선택 화면과 평가 시나리오 순서에 사용된다. 스킬의 발동 동작은 능력 처리기에 등록한다. 유지형 가드, 충전, 연속 공격처럼 여러 틱에 걸친 효과는 실행 시점과 종료 조건을 먼저 확인한다.
- 기본 공격은 `basicMeleeGeometry` 또는 `basicProjectileLaunches`에 연결한다. AI 예측도 같은 규칙을 읽는다. 캐릭터 선택용 아이콘과 무기 표시를 함께 확인한다.
- 맵은 `MapId`와 맵 목록에 등록한다. 틱별 위험 효과가 있으면 `environment`에 처리기를 만들고 맵 ID로 연결한다. 화면 효과는 `mapEffects`에 추가한다. 발판 종류, 시작 위치, 낙하 위험을 엔진과 AI에서 함께 확인한다.

## AI 판단을 수정하는 방법

`difficulty.ts`가 관측과 입력 지연을 적용한다. `controller.ts`는 목표를 선택하고 `movementEvaluation.ts`에서 이동 후보를 평가한다. `combat.ts`가 전투 행동을 제안하면 `resolveCombatMovement.ts`에서 이동과 스킬의 영향을 함께 비교하고 최종 행동을 고른다. 투사체, 근접 판정 또는 상태 효과를 바꿀 때는 먼저 공유 규칙에서 기존 구현을 찾는다.

## 검증

Node.js 22에서 `npm ci`를 실행 후 `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:engine`, `npm run test:bench:ai`, `npm run build`로 검사한다. 공유 규칙, 입력, AI 설정 모듈에는 `tsconfig.rules.json`의 엄격한 타입 검사도 적용된다. 브라우저에서는 `/mat-die/`의 1인전과 2인전, 일시정지와 재대전 흐름을 확인한다.

동작을 보존하는 변경은 [AI 틱별 비교 절차](ai-decision-benchmark.md)에 따라 변경 전 소스와 비교한다. 실행 비용을 측정할 때는 [엔진 성능 측정](engine-performance.md)의 시드, 실행 환경과 표본 조건을 기록한다. 과거 실험 스크립트의 커밋과 고정 픽스처는 해당 실험을 재현하는 데 사용한다.
