# AI 판단 성능과 결정론 검증

기준 소스는 `65112334744e14fc21eca2398b23061e267f5488`에서 추출한다. 현재 소스와 기준 소스는 같은 벤치마크 코드, Node와 의존성으로 번들링한다.

```powershell
$baseline = Join-Path (Get-Location) 'node_modules/.cache/mat-die/6511233'
New-Item -ItemType Directory -Path $baseline -ErrorAction Stop | Out-Null
git archive --format=tar --output="$baseline/src.tar" 65112334744e14fc21eca2398b23061e267f5488 src
tar -xf "$baseline/src.tar" -C $baseline
node src/engine/ai-decision-parity.mjs --baseline $baseline --candidate $baseline
node src/engine/ai-decision-parity.mjs --baseline $baseline
```

첫 실행은 비교기 자체를 점검한다. 두 번째 실행은 작업본을 비교한다. 처음 다른 경기의 시드, 좌석, 틱, 필드와 값을 출력한다. `--difficulties`, `--characters`, `--maps`, `--seeds`, `--seed`, `--seconds`로 경기 목록을 선택한다. 같은 목록에서 한 경기만 다시 돌리려면 `--match-id`를 추가한다. 입력 큐와 관측·학습·난수 상태는 매 틱의 엔진 상태에 포함된다. 후보와 최종 이동 점수는 기존 `diagnosePosition`의 출력 범위에서 비교한다.

2026년 12월 A 그룹의 경기 목록을 재실행하는 예시는 다음과 같다. 나머지 조건은 황무지의 닌자와 궁수다. 원본 B 그룹은 시드 1931과 `expert,perfect`를 사용한다.

```powershell
node src/engine/ai-benchmark.mjs --source-root $baseline --preset standard --difficulties easy,medium,hard,expert,perfect --maps volcano --characters scientist --seeds 2 --seed 731 --seconds 30 --workers 1 --profile-ai --out benchmark-results/phase0-volcano-scientist
```

- `--profile-ai`는 처리 및 판단 비용을 측정한다. `--profile-ai-internal`은 별도 실행으로 병목을 조사할 때 사용한다.
- `--raw-decision`은 판단 시간 표본을 별도 실행에서 수집한다. `summary.json`의 `all/perfect` 행에서 원시 p95·p99와 기존 구간 상한을 확인한다.
- `--warmup N`은 워커에서 본측정과 같은 계측 설정으로 N경기를 먼저 실행한다. 표준 경기 목록의 마지막 완전 난이도 대결을 포함한다. 예열 경기는 경기 표본에서 제외된다. `wallMs`에는 워커 시작과 예열이 포함되며 `matchLoopMs`는 본측정 경기의 실행 시간만 합산한다.
- 외부 소스 번들의 출처는 `sourceRoot`와 `engineBundleSha256`으로 확인한다. `harnessCommit`은 벤치마크 실행기의 커밋이다.

같은 머신에서 다른 벤치마크와 무거운 작업을 종료한다. 기준 반복 측정으로 예열 경기 수를 정한 뒤 `--warmup`에 그 수를 입력한다. 결과 폴더는 매 실행마다 새 이름을 사용한다.

```powershell
node src/engine/ai-benchmark-paired.mjs --baseline $baseline --out benchmark-results/phase1-paired --warmup 2
```

실행기는 후보 소스를 현재 작업 폴더에서 읽는다. `--candidate DIR`로 다른 소스 디렉터리를 지정할 수 있다. 대표 조건마다 같은 경기 목록으로 두 버전의 실행 순서를 번갈아 8쌍 측정한다. 개별 지표가 불확실하면 총 16쌍으로 확장한다. `report.json`에 조건별 회귀 상태와 비용 개선율 중앙값의 산술평균을 기록한다. 회귀가 확인되면 변경을 제외하고 16쌍 후에도 불확실하면 채택을 보류한다. 틱 대조와 전체 난이도·캐릭터·맵 검증은 별도로 수행한다.
