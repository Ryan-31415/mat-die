# 미래 전술 가치 후보 F

비교 기준은 완전 난이도의 D `91e5b105`와 PR #41 병합본 `db213db`의 E다. F는 `AISettings.futureTactics`로 활성화한다. 설정이 없으면 기본 D가 실행되며 `opponentForecast`만 활성화하면 E가 실행된다.

F는 반응 대기열을 통과한 관측에서 E의 확률 분포를 얻는다. 안전성과 기존 공격 기회가 비슷한 이동 후보를 최대 두 개 추가 비교한다. 쿨다운 이후 기본 공격, 미발동 스킬이 만드는 추가 노출, 지속형 궁극기의 즉시 사용과 300ms 보류를 평가한다. 기존 전투 선택기가 스킬 대안, 마나 기회비용, 보호 행동과 최종 실행 가능성을 계속 검사한다. 같은 판단 안에서 후보별 이동 궤적을 재사용하고 필요해질 때만 생성한다.

장기 지속 효과의 마지막 기회는 관측이 허용하는 지평에서 감쇠시킨다. 공격 범위, 방패, 회피, 효과 만료와 이동 분포를 반영하며 추정에는 현재 실행 경로의 연장을 사용한다. 화염구·그물·박쥐의 미발동 평가와 원거리 기본 공격 가치는 제한된 궤적 근사다. 네이팜은 예상 명중에 따른 화상만 평가한다. 활성 장판 및 투사체의 현재 위험은 이동 평가가 처리한다.

아직 완결되지 않은 범위는 능력별 미래 이동 재계산, 착지 후 재점프와 능력 사용의 결합, 해킹의 조작 반전 외 지속 디버프 모델 확대, 유인·반격·공간 통제·자원 교환의 직접 비교다. 이러한 항목은 F의 채택 근거에 포함하지 않는다.

## 개발 검증

저장소 루트에서 기준 소스를 준비한다. 경기 결과는 매 실행마다 새 출력 디렉터리에 저장한다.

```sh
mkdir -p node_modules/.cache/ft-d node_modules/.cache/ft-e benchmark-results
git archive 91e5b105 src | tar -x -C node_modules/.cache/ft-d
git archive db213db src | tar -x -C node_modules/.cache/ft-e
npm test -- src/ai/decision/abilityValue.test.ts src/ai/prediction/opponentForecast.test.ts
node src/engine/ai-tactical-benchmark.mjs --future-tactics --baseline node_modules/.cache/ft-d --current-e node_modules/.cache/ft-e --smoke --workers 1 --skip-cost --seed 18980707 --out benchmark-results/f-screen-18980707
```

`--development 640`은 D 상대 선별에 사용한다. `--final-future`는 시드당 공통 비교 275블록과 D 우선 675블록을 생성한다. 총 10,350경기이며 두 독립 시드를 동결하기 전에는 `--dry-run`으로만 일정을 확인한다. 아래 비용 명령에 `--live`를 추가하면 폐쇄 루프를 측정한다. `--screen`은 예열과 측정 반복을 절반으로 줄인 개발 검사다. `--memory F`는 별도의 메모리 측정이며 D와 E도 각각 새 프로세스에서 실행한다.

```sh
node --expose-gc src/engine/ai-forecast-cost.mjs --baseline node_modules/.cache/ft-d --before node_modules/.cache/ft-e --future-tactics
node --expose-gc src/engine/ai-forecast-cost.mjs --baseline node_modules/.cache/ft-d --before node_modules/.cache/ft-e --memory F --matches 200 --min-ticks 1000000
```

브라우저 실행기의 `ENGINE_BENCH_AI_POLICY=F` 또는 `E`와 `ENGINE_BENCH_MODE=single`을 사용하면 완전 난이도 정책을 D와 비교한다. `ENGINE_BASELINE`에서 D 커밋을 지정하고 `ENGINE_BROWSER_ASSETS`에서 빌드한 CSS 경로를 지정한다.

초기 개발 시드 `5709301`의 기본 맵 얼음 마법사·해커 18경기에서 F는 D 상대 2/4점, E 상대 3/4점을 냈다. D와 F의 자기 대전에서 비전략적 교착률은 둘 다 20.71%였다. 비교는 초기 구현의 단일 환경 블록이며 독립 검증에는 사용할 수 없다.

Node.js 22에서 시드 `18980707`로 기본 맵 얼음 마법사·해커와 정글 마법사 미러를 각각 한 블록씩 비교했다. 총 36경기에서 F는 D 상대 비미러·미러 모두 2/4점, E 상대 두 대진 모두 4/4점이었다. 비전략적 교착률은 D와 F 모두 18.39%였다. 대진별 한 블록이라 신뢰구간을 산출할 수 없고, D 대비 승점 개선 근거를 확보하지 못해 독립 대진으로 확대하지 않았다.

초기 고정 입력 측정에서 D 대비 대응 중앙값은 판단 평균 −3.24%, P95 −3.14%, P99 −10.39%였다. 이 실행에는 다른 작업이 함께 실행됐고 최종 후보의 해킹·이동 효과 평가가 포함되지 않았다. 해당 수치는 비용 합격 판정에 사용하지 않는다.

Node.js 22 타입 검사, 빌드와 AI 벤치마크 자체 검사 40경기가 통과했다. 린트 오류는 없었고 기존 경고 7개가 남았다. 전체 테스트에서 1,683개가 통과하고 182개를 건너뛰었으며, 완전 난이도 판단 추적 테스트 한 건이 동시 실행 중 제한 시간을 넘었다. 이 테스트를 포함한 관련 파일 3개의 단독 재실행에서 75개가 통과했다.

Chromium 156에서 같은 DOM 렌더러로 정글 1인전을 1.2초씩 두 번 측정했다. D와 F의 프레임 P95·P99는 모두 16.7~16.8ms였다. 정책별 입력 16회에서 입력 후 다음 표시 프레임의 P95는 모두 15.4ms였다. 다음 틱 이동과 일시정지 검사도 통과했다. 표본은 단기 헤드리스 동작 확인용이다.

경로 재사용 적용 이후 Node.js 22의 6회 대응 비용 검사에서 D 대비 고정 입력 판단 평균 +11.65%, P95 +17.58%, P99 +8.54%였다. 폐쇄 루프에서는 평균 +12.73%, P95 +19.78%, P99 +11.36%였다. 고정 입력 측정 이후 투사체 접촉도 예측 지평으로 제한했으므로 두 로그의 후보 번들 해시가 다르다. 두 검사 모두 평균 +10% 및 P95 +10%의 최소 기준을 넘었다. 이 결과와 D 상대 승점 측정에 따라 독립 채택 검증과 장시간 메모리 실행을 시작하지 않았다.
