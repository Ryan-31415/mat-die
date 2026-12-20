# MAT-DIE 저장소 작업 지침

이 지침은 저장소 전체에 적용한다. MAT-DIE는 React·TypeScript·Vite로 만든 브라우저 2D 대전 게임이다. AI 상대 1인전과 한 키보드를 사용하는 로컬 2인전을 지원한다.

## 작업 시작

- `git status --short --branch`와 작업 대상 브랜치를 확인한다. 기존 변경이 있거나 다른 브랜치가 작업 중이면 필요한 경우 별도 worktree를 사용한다.
- 코드 변경은 기본적으로 작업 브랜치와 PR을 사용한다. 커밋, 푸시, PR 생성·병합은 사용자가 승인한 대상과 범위에서 수행한다. `main`으로의 푸시는 GitHub Pages 배포 워크플로를 실행한다.
- 로컬에서는 CI와 같은 Node.js 22 및 npm을 사용한다. `npm ci`로 의존성을 설치하고 `npm run dev`를 실행한 뒤 `http://localhost:8080/mat-die/`를 연다. PowerShell에서 npm 실행 정책 오류가 발생하면 `npm.cmd`를 사용한다.

## 코드 위치

| 경로 | 역할 |
| --- | --- |
| `src/App.tsx`, `src/pages/Index.tsx` | 라우팅과 메뉴에서 매치·결과 화면까지의 흐름 |
| `src/components/game/`, `src/components/ui/` | 게임 화면·렌더러와 공용 UI 컴포넌트 |
| `src/hooks/useKeyboard.ts`, `src/hooks/useGameEngine.ts` | 키 입력 수집, 실시간 엔진 구동 및 React 상태 연결 |
| `src/engine/round.ts`, `src/engine/match.ts`, `src/engine/headless.ts` | 공통 전투·라운드·매치 규칙과 헤드리스 실행 |
| `src/engine/realtime.ts`, `src/engine/input.ts` | 고정 틱 실행 시계와 입력 상태 |
| `src/types/game.ts`, `src/types/map.ts`, `src/types/ai.ts` | 캐릭터·맵 정의와 AI 설정·프리셋 |
| `src/types/combatPhysics.ts`, `src/types/projectile.ts` | 공유 이동·충돌·투사체 규칙 |
| `src/hooks/ai/`, `src/hooks/gameAI.ts` | AI 관측·예측·의사결정·학습과 호출 인터페이스 |
| `src/test/`, `docs/` | 테스트 지원 코드, 평가 시나리오·픽스처, 기술 문서 |

## 변경 원칙

- 전투 규칙은 `src/engine/`과 기존 공유 함수에 둔다. 브라우저와 헤드리스는 같은 엔진을 사용한다. 렌더러와 React 훅은 엔진 상태를 화면에 연결한다.
- 60 TPS 고정 틱, 틱별 입력, 시드로 재현 가능한 난수 경로를 보존한다. 전투·입력 변경이 라운드 전환, 초기화, 일시정지, 짧은 키 입력에 영향을 주는지 확인한다.
- 캐릭터·맵·충돌 규칙을 변경할 때 AI 예측과 화면의 판정 표시가 실제 전투 규칙과 일치하는지 확인한다. AI 변경에서는 난이도별 관측 범위, 입력 지연 및 학습 동작에 미치는 영향을 확인한다.
- 화면이나 에셋 경로를 바꿀 때 `vite.config.ts`의 `/mat-die/` 기본 경로와 `src/App.tsx`의 라우터 설정을 함께 확인한다. 사용자에게 보이는 문구는 주변 한국어 UI와 용어를 맞춘다.
- `src/test/` 아래 추적된 평가 데이터와 기준 픽스처는 참조하는 테스트를 확인한 뒤 수정한다. 로컬 빌드와 벤치마크 산출물은 `dist/`, `benchmark-results/` 등 용도에 맞는 무시 경로에 둔다.

## 검증

| 명령 | 범위 |
| --- | --- |
| `npm test -- src/hooks/useGameEngine.test.tsx` | 일반 Vitest 설정에서 특정 파일 검증 예시 |
| `npm run test:engine` | Node 환경에서 `src/engine/` 테스트 |
| `npm test` | jsdom 설정의 전체 Vitest 테스트 |
| `npm run lint` | ESLint 검사 |
| `npm run build` | Vite 프로덕션 번들 생성 |
| `npm exec -- tsc --noEmit -p tsconfig.app.json` | 필요 시 앱 TypeScript 타입을 별도로 검사 |

- `.github/workflows/ci.yml`은 린트, 전체 테스트, 엔진 테스트, 빌드를 각각 실행한다. 영향 범위에 맞는 테스트부터 실행하고, 필요한 경우 CI 범위까지 넓힌다. 화면·입력 변경은 관련 게임 모드에서 브라우저 동작도 확인한다.
- 성능 변경은 비교 대상 커밋, 환경, 시드와 시나리오를 기록한다. 엔진 변경은 헤드리스 처리량과 브라우저 프레임·입력 응답을 각각 측정한다. AI 최적화는 동일 경기의 틱별 동작을 비교하고 기준과 후보를 같은 환경에서 교대로 측정한다. [엔진 성능 검증](docs/engine-performance.md) · [AI 벤치마크](docs/ai-benchmark.md) · [AI 결정론 및 짝지은 비교](docs/ai-decision-benchmark.md)
- 실패한 검사는 필요하면 변경 전 기준에서 재현해 회귀 여부를 판단한다. 최종 보고에는 실제로 실행한 검사와 확인하지 못한 범위를 명시한다.
