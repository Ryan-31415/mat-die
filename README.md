# MAT-DIE (맞다이)

**브라우저에서 즐기는 2D 1대1 액션 대전 게임**

서로 다른 캐릭터의 공격, 스킬, 궁극기를 활용하고 맵의 지형과 환경 효과에 대응하여 상대를 쓰러뜨리는 게임입니다. AI와 혼자 대전하거나 한 키보드에서 두 명이 대전할 수 있습니다. AI를 활용한 개발로 시작한 오픈소스 프로젝트로, 자체 게임 엔진과 전투 AI를 발전시키고 있습니다.

[게임 플레이](https://ryan-31415.github.io/mat-die/) · [Wiki](https://github.com/Ryan-31415/mat-die/wiki) · [버그 제보](https://github.com/Ryan-31415/mat-die/issues) · [토론](https://github.com/Ryan-31415/mat-die/discussions)

## 주요 기능

- **1인 전투:** 캐릭터와 AI 난이도 및 성향을 선택하여 대전합니다.
- **2인 대전:** 같은 키보드를 사용하는 로컬 대전입니다.
- **10종의 캐릭터와 5종의 맵:** 서로 다른 공격 방식, 스킬, 궁극기 및 환경 효과를 제공합니다.
- **전투 설정:** 1·3·5라운드, 라운드 제한 시간 30·60·90초 또는 무제한, 사운드 효과 설정을 지원합니다.
- **맞춤형 AI:** 반응 지연, 입력 정밀도, 정보 접근, 예측, 학습 및 성향을 조절할 수 있습니다.

## 캐릭터

| 캐릭터 | 스킬 | 궁극기 |
| --- | --- | --- |
| 검투사 | 방어 | 분노 |
| 궁수 | 독화살 | 속사 |
| 마법사 | 대형 파이어볼 | 각성 |
| 닌자 | 돌진 | 은신술 |
| 과학자 | 전자총 | 테슬라 코일 |
| 사냥꾼 | 그물 투척 | 집중 사격 |
| 사신 | 박쥐 | 유체화 |
| 얼음 마법사 | 눈사태 | 눈보라 |
| 해커 | 사이버 공간 | 해킹 |
| 로켓티어 | 유도 로켓 | 네이팜 |

캐릭터의 상세 능력치와 기술 정의는 [캐릭터 목록](src/game/characters/catalog.ts)을 참고하세요.

## 맵

| 맵 | 주요 환경 효과 |
| --- | --- |
| 기본 아레나 | 별도의 환경 효과 없음 |
| 황야 | 모래폭풍 |
| 공동묘지 | 번개와 영혼 영역 |
| 정글 | 낙엽과 투사체를 차단하는 덩굴 |
| 화산 | 용암 바닥 |

지형과 환경 효과는 [맵 목록](src/game/maps/catalog.ts)에 정의합니다.

## 조작법

| 동작 | 플레이어 1 | 플레이어 2 |
| --- | --- | --- |
| 이동·점프·하강 | W / A / S / D | 방향키 |
| 기본 공격 | F | Shift |
| 스킬 | G | Enter |
| 궁극기 | H | `\` |

1인 전투에서는 플레이어 1의 조작법을 사용합니다.

## AI 시스템

AI는 전투 상태를 관측하고 상대의 움직임, 투사체 및 환경 위험을 예측하여 이동과 공격을 결정합니다. 캐릭터별 전술, 상대 패턴 학습, 난이도별 입력 처리 및 성향 설정을 지원합니다.

| 난이도 | 기본 반응 지연 | 입력 정밀도 |
| --- | ---: | ---: |
| 초급 | 200–300ms | 75–85% |
| 중급 | 125–200ms | 85–95% |
| 상급 | 75–125ms | 98–100% |
| 최상급 | 25–75ms | 100% |
| 완전 | 0ms | 100% |

위 수치는 기본 프리셋의 설정값이며 실제 화면 입력 지연이나 승률을 의미하지 않습니다. 세부 설정을 변경하여 사용자 지정 AI도 구성할 수 있습니다.

- [AI 설정 및 프리셋](src/types/ai.ts)
- [AI 구현](src/ai/)
- [AI 판단 개선 보고서](AI_DECISION_REPORT.md) — 특정 기준 커밋과 실험 조건에 대한 기록

## 기술 스택 및 아키텍처

TypeScript · React · Vite · Tailwind CSS · shadcn/ui · Vitest · GitHub Actions

자체 엔진은 기본 60 TPS 고정 틱으로 전투를 처리합니다. 실시간 게임과 헤드리스 시뮬레이션은 라운드 및 매치 규칙을 공유합니다. 헤드리스 실행에서는 렌더링 없이 시드와 입력을 제어하여 경기 재현 및 성능 평가를 수행할 수 있습니다.

| 경로 | 역할 |
| --- | --- |
| [src/engine/](src/engine/) | 매치, 라운드, 실시간 실행, 헤드리스 시뮬레이션 및 벤치마크 |
| [src/hooks/useGameEngine.ts](src/hooks/useGameEngine.ts) | React 화면과 게임 엔진 연결 |
| [src/ai/](src/ai/) | AI 관측, 예측, 판단, 학습 및 캐릭터별 전술 |
| [src/components/game/](src/components/game/) | 게임 화면과 사용자 인터페이스 |
| [src/types/](src/types/) | 게임 데이터, 규칙 및 타입 |
| [src/test/](src/test/) | AI 평가 및 테스트 지원 코드 |
| [docs/](docs/) | 기술 문서 |
| [.github/workflows/](.github/workflows/) | CI 및 GitHub Pages 배포 |

[코드 구조와 콘텐츠 추가 방법](docs/architecture.md)

## 로컬 실행

CI와 동일한 Node.js 22 및 npm 사용을 권장합니다.

```bash
git clone https://github.com/Ryan-31415/mat-die.git
cd mat-die
npm ci
npm run dev
```

브라우저에서 <http://localhost:8080/mat-die/>를 열면 됩니다.

프로덕션 빌드 및 미리 보기:

```bash
npm run build
npm run preview
```

빌드 결과는 `dist/`에 생성됩니다.

## 테스트 및 벤치마크

| 명령 | 용도 |
| --- | --- |
| `npm run lint` | ESLint 검사 |
| `npm run typecheck` | TypeScript 타입 검사 |
| `npm test` | Vitest 테스트 |
| `npm run test:watch` | 변경 감지 테스트 |
| `npm run test:engine` | 엔진 전용 테스트 |
| `npm run bench:engine -- 1000 5` | 헤드리스 엔진 벤치마크 |
| `npm run bench:physics` | 물리 연산 벤치마크 |
| `npm run bench:browser -- 5 2500` | 브라우저 실시간 성능 벤치마크 |

브라우저 벤치마크에는 별도의 브라우저 및 빌드 환경 설정이 필요할 수 있습니다. 실행 조건, 기준 커밋, 측정 결과 및 검증 한계는 [게임 엔진 변경 및 성능 검증](docs/engine-performance.md)을 참고하세요.

GitHub Actions의 CI는 린트, 타입 검사, 전체 테스트, 엔진 테스트 및 빌드를 실행합니다. `main` 브랜치의 배포 워크플로는 GitHub Pages에 게임을 게시합니다.

## 문서 및 기여

[GitHub Wiki](https://github.com/Ryan-31415/mat-die/wiki)는 게임 가이드와 기술 문서를 정리할 공간입니다. 현재 기술 자료는 [docs/](docs/) 및 [AI 판단 개선 보고서](AI_DECISION_REPORT.md)에서도 확인할 수 있습니다.

버그나 개선 제안은 [Issues](https://github.com/Ryan-31415/mat-die/issues)에 등록해 주세요. 코드 변경은 별도 브랜치에서 작업하고 관련 테스트와 함께 Pull Request로 제출해 주세요.

## 라이선스

이 프로젝트는 [GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE)에 따라 배포됩니다.
