# 작업 4-B 마법사 낙하 스킬 단일 후보

기준 main/PR #12 병합 SHA: 04fd3b735e9b549fd24816f8934295fed7022d05. 별도 work/stage4-b-mage-skill worktree에서 준비한 미커밋 후보다. 전투 0경기, 공식 CPU 측정 0회, 채택 보류. 기존 worktree/번들/기록을 보존했다.

## 현재 실제 규칙

마법사는 공격18, 기본 공격1000ms/탄속800/24×24이다. 스킬40MP·3500ms는 공유 mageFireballLaunch로 상대의 현재 x+20, y=0에 45×45 화염구를 만들며 vy800·기본 피해×1.75다. 폭발 반경205는 시각 효과이고 범위 피해 판정이 아니다. 실제 직격은 getProjectileCollisionTime의 swept 45×45 대 플레이어40×40 판정이다.

중력이 없는 낙하 화염구는 발판과 바닥을 통과한다. 적 직격, 덩굴·코일 충돌, 화면 밖 이탈에서 projectileImpactZone으로 화염 지대를 만든다. 화면 밖 이탈은 projectile top y>500인 콜백의 중심 위치다. 바닥 y480이나 목표 발판 위에 지대를 가정하지 않았다. 방패 정면 흡수에서는 지대를 만들지 않는다. 적 직격 때만 원 화염구 x 주위 -84/-42/0/42/84에 유성5발(vy800,24×24,원 피해×0.33)이 추가된다. 미래 난수를 읽지 않는다.

화염 지대235×235·4초, tickRate100ms, 각 틱 원 투사체 피해×0.03. 생성 시 lastTick=createdAt이므로 첫 피해는 최소100ms 뒤다. 직사각형 겹침이며 적에게만 적용한다. 지대 중첩은 엔진에서 합산되지만 추가 후보는 기존 아군 화염이 이미 덮는 구간을 보수적으로 제외한다.

기본 재생7.2MP/s, 궁극기100MP·5초·공격+30%·재생×1.5, 주변 화염 고리 규칙은 그대로다. 직접 피해는 회피/무적/방패 등에 막힐 수 있고, 지대 피해는 회피를 통과하지만 무적은 통과하지 않는다. 이번 추가 사용은 기존 targetVulnerable 조건을 유지한다.

## 기존 판단과 단일 후보

기존 Mage 분기는 fallTime 시점의 예상 x 변화가 48px(빙결/속박80px)×기존 skill 성향 계수 안에 있는지와 덩굴 차단으로 직접 사용을 허용한다. 실제 swept 직격의 판정을 그대로 대체한 것은 아니다. 기존 직격 허용, 마나 reserve, 쿨다운, 침묵/클론, 궁극기 우선 정책을 유지했다.

기존 판단이 거절한 경우에만 mageSkillOutcome 한 번을 호출한다. 실제 발사 정의, stepProjectileMotion, 충돌 함수, 관측된 덩굴/기존 코일 예측 snapshot, projectileImpactZone, hazardProperties를 재사용한다. 직격 성공과 지대 생성/접촉을 별도로 반환한다. 실제 직격을 예상한 경우 기존 거절을 지대 명목으로 우회하지 않는다. 명중하지 않은 화염구가 생성할 수 있는 지대에 첫100ms 이후 최대3개 관측 예측점을 검사하며, 두 연속 접촉이 기존 아군 화염에 덮이지 않을 때만 추가 사용한다.

추가 사용은 시전 시점에 기절/빙결이 아니고, prediction>0·캐릭터 이해도≥50이며 기존 성향 허용 확률이1인 경우에 한한다. 이 경우 기존에는 하지 않던 확정 roll을 소비하지 않아 기존 RNG stream과 기본 공격 roll을 보존한다. 확률적 성향 허용이 필요한 설정에는 기존 정책을 유지한다. 기존 직접 사용의 성향 roll은 바꾸지 않는다.

직접 원시 피해와 지대 sampledPotentialDamage를 분리했다. 후자는 관측 예측대로 머무를 때의 조건부 접촉 피해 합이며 확률·확정 피해·보정된 기대 피해가 아니다. 일반 상태 최대3틱은 0..2.835 원시 피해 범위로 해석해야 하며 상대의 회피 입력이나4초 전체 효과를 알 수 없다. 강제 이동 차단/감속 가치를 부여하지 않았다.

## A/B 고정 관측

23개 장면에서 이동 입력·기본 공격·궁극기 입력과 난수 호출 횟수를 대조했다. 실제 스킬 입력 차이와 메모리, 조건부 효과/궤적 스텝 수는 ignored docs/stage4-b/fixed-scenes.json에 보존한다. 이 표는 승률 증거가 아니다.

| 장면 | A | B | 실제 규칙의 예상 접촉 | 새 지대 접촉/표본 | 성향 RNG A/B |
|---|---|---|---|---|---|
| stationary | 사용 | 사용 | target | 3/3 | 1/1 |
| walking right: missed body, useful low pool | 보류 | 사용 | boundary | 3/3 | 0/0 |
| walking left: missed body, useful low pool | 보류 | 사용 | boundary | 3/3 | 0/0 |
| fast retreat: leaves both body and pool | 보류 | 보류 | boundary | 0/3 | 0/0 |
| jumping above the boundary pool | 보류 | 보류 | boundary | 0/3 | 0/0 |
| falling | 사용 | 사용 | target | 3/3 | 1/1 |
| different platform heights | 보류 | 보류 | boundary | 0/3 | 0/0 |
| already covered by own fire | 보류 | 보류 | boundary | 0/3 | 0/0 |
| high jungle vine blocks both effects | 보류 | 보류 | vine | 0/3 | 0/0 |
| low jungle vine: removal is not a direct hit | 보류 | 사용 | vine | 3/3 | 0/0 |
| volcano landing remains a movement decision | 보류 | 사용 | boundary | 3/3 | 0/0 |
| graveyard lightning and soul | 보류 | 사용 | boundary | 3/3 | 0/0 |
| insufficient mana | 보류 | 보류 | boundary | 3/3 | 0/0 |
| cooldown | 보류 | 보류 | boundary | 3/3 | 0/0 |
| silenced | 보류 | 보류 | boundary | 3/3 | 0/0 |
| caster stunned | 보류 | 보류 | boundary | 3/3 | 0/0 |
| caster frozen | 보류 | 보류 | boundary | 3/3 | 0/0 |
| frozen | 사용 | 사용 | target | 3/3 | 1/1 |
| rooted | 사용 | 사용 | target | 3/3 | 1/1 |
| invulnerable opponent | 보류 | 보류 | boundary | 0/3 | 0/0 |
| evading opponent | 보류 | 보류 | boundary | 3/3 | 0/0 |
| ultimate already active | 보류 | 사용 | boundary | 3/3 | 0/0 |
| ultimate activation retains priority | 보류 | 보류 | boundary | 3/3 | 1/1 |

직격 또는 제어 상태의 기존 사용은 유지됐고, 느린 좌우 이동·낮은 덩굴·낮은 경로의 조건부 지대만 추가 허용됐다. 빠른 이탈, 상단 발판/점프, 높은 덩굴, 기존 아군 화염, 자원 부족·쿨다운·시전자 제어·상대 회피/무적은 추가 사용하지 않았다. 화산/묘지 장면은 이동 보상/위험 정책의 동일성을 확인했으며 유리한 실제 착지/승률을 입증하지 않는다.

## 검증과 기존 실패

최종 선택 검사 452통과/8실패. 시작 전 공통427개는419통과/8실패다. 최종 실패8건의 이름과 failureMessages 전체가 시작 전과 정확히 동일하다. 방패 마나 경계6건, 로켓600 기대값1건(현재640), 그물 -105/325 기대값1건(현재 -95/315)을 수정하거나 비활성화하지 않았다.

새 Mage 검사32개, 눈보라22개, 엔진77개 통과. 최신 규칙 A와 비대상9종1350전이 및 스킬 불가 Mage150전이에서 반환 입력·메모리·session RNG 전체가 동일하다. 기존4-A의1500회 검사도 통과했다. 고정 엔진 장면은 유한한 단위 검사이며 대전 평가가 아니다.

변경 파일 lint와 production build 통과. 앱 TypeScript는 기존 HazardRenderer.tsx:128 TS2322 한 건이며 시작 전후 진단 원문이 동일하다. 전체 테스트가 통과했다고 주장하지 않는다. 테스트 총 259.90초, 예산300초 안에서6회 유한한 실행을 보존했다. 초기 장면 검사에서 발견한 지대 fixture 좌표/예상 방패 접촉 좌표를 바로잡고, 첫100ms 틱·확정 성향 RNG·시전 제어 조건을 검증했다. 전투 점수에 따른 후보/가중치 탐색은 하지 않았다. 빌드의 기존 Browserslist/큰 chunk 경고와 브라우저 실제 플레이 미검증이 남는다.

## 비용, 소스 및 다음 단계

런타임 변경은 combat.ts의 Mage 분기/확정 roll 처리와 신규 mage.ts뿐이다. controller/navigation/world, 눈보라 정합성, 이동 보상, 궁극기 정책, 난이도/관측, 엔진/투사체/캐릭터 정의는 A와 소스 해시가 동일하다. 추가 시뮬레이션은 이동 후보별이 아니라 이미 선택된 행동에서 최대1개 낙하 경로다. 통상60Hz/500px arena에서 약40~41스텝 뒤 종료하고 지대 접촉은 최대3회다. 기록된 장면 최대 40스텝이다. 작은 shot/outcome/직사각형 객체 및 targetAt의 기존 보간 객체가 추가되며, 매 스텝 새 낙하 경로나 RNG를 만들지 않는다. 예측 범위는 opponent/projectiles/environment/frame 중 최솟값이다. 공식 CPU +10% 기준은 미확정이다.

A 번들: fe223ba3d3df5078884d669b60953f289f8288d51f848b7f2169c4b76013a6b8
B 번들: 260568d7c8cdfea619a3a1b422b026f54ca0decbbe85a114cdf214c605d33fca
소스 지문: d69b81c937c7dba1901296429da619b1c813b9f145e3126e30381dac790ee37c

새 도구는 고정 장면 비교를 위해 chooseCombat export를 추가하므로 과거4-A의b67d0d…와 번들 SHA가 다르다. A의 런타임 소스는 기존4-A 동결 소스와 동일하며, 기준 Git은 병합 완료04fd3b7이다. A/B 및 raw tests/types/build/lint/scene 기록은 새 worktree의 ignored docs/stage4-b에 별도 보존한다. 관련 작은 manifest/report만 src/test에 둔다. 번들 생성 도구는 기존 파일 덮어쓰기를 거부한다.

새 시드 제안은 개발2865739403/미사용1648032917이다. root의 작은 manifest/report/audit/checkpoint/results/spec 자료80개에서 일치가 없었고 대형4개, 원시 shard/worktree/외부 기록은 제외했다. 전역 미사용을 확정한 것이 아니며 실제 평가 승인 시 재확인/최종 동결해야 한다. 160경기 예산은 이번에0경기 사용했다.

4-C는 이 B를 성공 후보로 전제하지 말고, 동일04fd3b7 규칙/4-A 정합성 아래 A와 B를 보존한 채 별도 승인 범위를 정해야 한다. 최종 평가는 지정4매치업×5맵×2새 시드×양진영×변경전후, 최대160경기이며 별도 승인 후에만 실행한다. 순수 지대 피해가 작고 상대 회피 반응·콜백 단위 경계 위치에는 불확실성이 있어, 추가 사용이 마나 효율이나 생존을 악화시키지 않는지 평가해야 한다. 기존 직접 사용의 근사·미래 방패/반사 변화·유성 후속 효율은 이번 후보가 해결한 것으로 표시하지 않는다.

커밋·푸시·PR, 작업4-C/작업5를 진행하지 않았다. 사용자 검토를 기다린다.
