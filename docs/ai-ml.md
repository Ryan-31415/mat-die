# 상대 행동 예측과 교전 전략 실험

기준은 `72f37694ff2e6e03e2e0efd1b977b163fabe9997`의 규칙 AI다. 일반판은 규칙 AI를 유지한다. 실험 모델을 개발판에서 직접 불러올 수 있다. 결과와 한계는 [실험 보고서](ai-ml-results.md)에 정리한다.

## 대전과 기록

1. `npm run dev` 또는 `npm run build:dev`로 개발판을 연다. 게임 설정에서 모델 파일을 고른 뒤 1인 전투에 쓸 조건을 선택한다. 예측만 기록하는 조건은 AI 조작을 바꾸지 않는다. 모델 해제, 호환 오류, 페이지 새로고침 시 규칙으로 돌아온다.
2. 학습용 대전 기록을 켜면 1인 전투는 AI 관점으로, 2인 대전은 양쪽 관점으로 자동 저장한다. 예측만 기록하려면 기록 스위치도 켠다. 페이지를 새로 열면 기록은 꺼진다. 원본 조작 키나 영상을 저장하지 않는다.
3. 게임 설정에서 경기를 선택해 JSONL로 내보낸다. 같은 브라우저와 주소의 IndexedDB에서 기존 기록을 확인하고 삭제할 수 있다. 기록 한도는 64 MiB이며 공간 부족이나 쓰기 지연 시 기존 기록을 보존하고 저장을 중단한다. 개발용 원본은 `benchmark-results/` 아래에서 관리한다. 게임과 학습 도구 모두 외부 업로드가 없다.

개별 경기의 조각은 순서대로 합친 뒤 발동을 연결한다. 중단, 누락, 버전 오류, 중복을 구분한다. 같은 경기 ID에 다른 내용이 있으면 처리를 중단한다. 재대결은 처음 시작한 경기와 같은 그룹이다. 사람 기록은 그룹 해시로 학습 80%, 조정 10%, 최종 10% 구간에 할당한다. 실제 비율은 표본에 따라 달라진다. 자동 대전은 시드 구간을 분리하고 상대 캐릭터마다 맵 하나를 최종 검증에 남긴다. 두 진영과 모든 라운드는 같은 그룹에 속한다.

## 재현 방법

저장소 루트, Node 22, 기존 npm 개발 의존성을 사용한다. 각 실행은 새 출력 폴더를 요구한다. 기존 기준본이 있으면 동결 단계를 생략한다. 아래는 PowerShell 예시다.

```powershell
$d = 'benchmark-results/ml-72f3769'
npm.cmd run ml:freeze -- $d
node src/engine/ai-decision-parity.mjs --baseline $d --candidate $d
node src/engine/ai-decision-parity.mjs --baseline $d
npm.cmd run ml -- collect --out "$d/corpus-v2" --split train --pairs 240 --seconds 30 --workers 3 --seed 13197
npm.cmd run ml -- collect --out "$d/validation-v2" --split development --pairs 60 --seconds 30 --workers 3 --seed 43213
npm.cmd run ml -- train --train "$d/corpus-v2/records.jsonl" --validation "$d/validation-v2/records.jsonl" --out "$d/mlp-a" --seed 38147 --pairs 36 --workers 4 --epochs 7 --seconds 24
$m = "$d/mlp-a/models.json"
npm.cmd run ml -- replay --models $m --out "$d/replay-v2" --pairs 5 --seconds 7 --workers 4 --seed 3406
npm.cmd run ml -- shadow --models $m --out "$d/shadow-v2" --pairs 30 --seconds 20 --workers 4 --seed 7245
npm.cmd run ml -- evaluate --models $m --out "$d/evaluate-v2" --pairs 40 --seconds 24 --rounds 3 --workers 4 --seed 41305
npm.cmd run ml -- profile --models $m --out "$d/cost-v2-perfect" --pairs 3 --seconds 7 --repeat 4 --warmup 3 --workers 1 --seed 5073 --preset perfect
```

- 실제 자료는 먼저 `npm run ml -- inspect --human "경로1,경로2" --out 새폴더`로 검사한다. 같은 `--human` 옵션을 학습에 더하면 공통 예측 모델을 다시 훈련한다. 표본이 있는 경우 자동 전용, 1인 추가, 2인까지 포함한 결과를 자료 출처별로 분리한다. 사람의 미선택 행동에는 보상을 만들지 않는다.
- 중단된 훈련은 같은 설정에 `--resume 이전폴더/epoch-번호.json`과 새 출력 경로를 지정한다. 엔진, 기준본, 실행기, 자료, 설정 해시가 달라지면 거부한다. 개발판에는 `models.json`만 필요하다. 오프라인 비교에는 같은 폴더의 `comparators.json`도 필요하다.
- `compare`는 교전 거리 단순 규칙, 이긴 경기의 행동을 모방한 모델, 강화학습을 기존 규칙과 비교한다. `evaluate`에 `--split final`과 새 시드를 지정하면 보류한 상대·맵 조합을 사용한다. 튜닝은 개발 자료로만 한다.
- `run.json`은 실행 환경과 해시를, `schedule.json`은 대전 목록을, `protocol.json`은 모델과 판정 기준을 담는다. 훈련 시에는 `dataset.json`, `validation.json`, 회차별 행동과 중간 저장 파일을 남긴다.

### 실전 43경기·13경기 실험

두 내보내기 파일의 경로를 각각 `$original`, `$expanded`로 지정한다. 이번 실험에서는 기본 해시 분할 대신 고정 목록을 사용한다. 경기 식별자를 담은 목록과 실전 기록은 로컬 결과 경로에 보관한다.

```powershell
$d = 'benchmark-results/ml-72f3769'
$partition = "$d/human-plan-v3.json"
node scripts/ml/human-plan.mjs $original $expanded $partition
npm.cmd run ml -- timing-study --out "$d/timing-study" --train "$d/corpus-v2/records.jsonl" --human $expanded --human-plan $partition --epochs 8 --seed 41235
npm.cmd run ml -- train --out "$d/train-lead-draw02" --train "$d/corpus-v2/records.jsonl" --validation "$d/validation-v2/records.jsonl" --human $expanded --human-plan $partition --fold 1 --timing-format lead --draw-reward 0.2 --auxiliary damage --reward-cap 0.1 --rounds 3 --pairs 36 --epochs 7 --seed 41235
```

`timing-study`는 실전 개발 기록의 다섯 분할에서 두 구간(`windows`), 세부 구간(`fine`), 남은 시간(`lead`)을 비교한다. 확장 모델은 과학자의 발사 확률을 별도로 계산한다. 기존 기록의 여섯 확률값 형식은 그대로 읽고 쓴다. 취소·과충전 후 재충전에서 나온 발사를 이전 충전에 연결하지 않는다.

보상 실험은 `--draw-reward`에 0, 0.2, 0.5를 쓰고 `--reward-cap`에 0, 0.05, 0.1, 0.2를 쓴다. `--auxiliary`는 `round,damage,position,mana,response` 중 하나 이상이다. 회피 실험은 같은 대전 설정에서 예측 사용 여부로 입력이 처음 달라진 시점부터 최대 24틱의 피해와 소비 차이를 비교한다. 그 차이에는 이후 양쪽의 반응도 포함된다. 피해와 마나 점수는 판단이 적용된 시간 구간에 귀속하므로 이전 행동이 발사한 투사체의 지연 명중까지 정확히 귀속하지는 않는다.

최종 실전 자료는 후보와 판정 기준을 고정한 뒤 `inspect --split final --preset perfect --models 경로 --human $expanded --human-plan $partition --out 결과경로`로 비교한다. 모델의 분할 해시가 고정 목록과 같아야 한다. 개발 중에는 `inspect`의 기본 분할을 사용한다. 실전 자료의 예측 비교와 승률을 측정하는 자동 대전은 각각 결과를 기록한다.

## 판단과 검증

전투 틱은 60 Hz다. 난이도별 지연을 통과한 관측에서 57개 입력을 만든다. 상대 행동 예측은 은닉층 32·16개의 신경망으로 평타·스킬·궁극기별 다음 1~9틱과 10~24틱의 발동 가능성을 계산한다. 같은 틱은 제외하고 끝까지 관찰하지 못한 구간은 학습에서 가린다. 방패 시작과 충전 시작은 스킬로 세고 과학자의 발사·취소·과충전은 구분한다. 0.5 이상인 예측의 정밀도와 실제 사건별 포착률을 따로 본다. 지연에 따라 사용 가능한 예측 구간이 줄어든다.

상대가 공격 가능한 방향과 거리에 있을 때 신뢰도 0.35 이상이면 간격을 조절한다. 임박한 위험이 0.75 이상이면 해당 행동의 개발용 자동 대전 검증 자료를 확인한다. 같은 단기 구간에서 0.75 이상인 예측이 최소 30건이고 그중 75% 이상이 맞아야 기존 전투 판단의 위험 조건에 연결한다. 근거가 없으면 거리만 조절한다. 빗나간 예측은 다음 신뢰도를 낮춘다. 초급은 전략만 활용하고 사용자 지정의 예측과 패턴 학습 설정을 구분한다. 분신에 모델을 전달하지 않는다.

전략은 16개 은닉 유닛으로 접근·압박·거리 유지의 확률을 낸다. 가까운 교전에서만 실행하고 늦은 열세에서 후퇴를 제외한다. 실제 적용된 선택만 경기 승리 보상과 과거 묶음의 예상 보상 차이로 갱신한다. 탐색은 자동 대전에서만 별도 난수로 진행한다. 실전에는 최고 확률 전략을 사용하고 긴급 탈출, 마무리, 회복 등 기존 우선 조건을 유지한다.

승률은 완료 경기 전체에서 승리한 비율이다. 무승부 절반을 포함한 승점률은 따로 표시한다. 진영 교환 쌍을 2,000회 재추출해 차이의 95% 신뢰구간을 구한다. 최소 30쌍과 조건별 30기회를 요구한다. 개별 영역은 실수율 차이 상한이 음수이고 승률 차이 하한이 −2%p보다 커야 한다. 통합은 승률 차이 하한이 양수이고 네 주요 상황의 평균 실수율 차이 상한이 음수이며 각 상황 악화 상한이 5%p 이하여야 한다. 이 수치들은 실험용으로 정한 기준이다. 성능과 독립 대전 검증까지 통과해야 일반판에 채택한다.
