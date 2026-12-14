# 스탠리 재고(구매가능 컬러·수량) 아침 조회 절차

관리자 아티팩트: https://claude.ai/artifact/CXk5jwa35PVEDwjcHarJDJ
대상: `map.json`에 있는 스탠리 상품(s번호 ↔ 29CM 상품번호 `p29` ↔ 카카오 상품번호 `kakao`).

## 0. 준비
- 사용자 PC의 **내장 브라우저**(`mcp__remote-devices__Claude_Browser__*`)를 쓴다. 긴 결과를 한 번에 돌려받을 수 있어서다.
  도구가 없거나 PC에 연결되지 않으면 아무것도 바꾸지 말고 "PC가 꺼져 있어 조회하지 못했다"고만 알린다.
- 이 저장소를 받아 둔다(작업 폴더 `/home/claude/yonghwa-catalog`).

## 1. 29CM (약 1~2분)
1. 내장 브라우저로 `https://www.29cm.co.kr/products/3378526` 을 연다.
2. `javascript_tool`로 `scan29.js` 내용을 그대로 실행한 뒤,
   `window.__reset29(); window.__P29=[map.json의 p29 목록(중복 제거)]; window.__run29(3); 'started'` 실행.
3. 30초 간격으로 `JSON.stringify(window.__st29)` 확인 → `phase:"done"` 이 될 때까지.
   (진행 중에는 그 탭을 다른 주소로 옮기지 않는다. 결과는 localStorage `__s29`에도 저장된다.)
4. `window.__txt29()` 결과 문자열을 그대로 `s29.txt` 파일로 저장한다.

## 2. 카카오 선물하기 (약 10~30초)
1. 같은 탭을 `https://gift.kakao.com/brand/10941` 로 이동.
2. `scanKakao.js` 내용 실행 후 `window.__PK=[[no,kakao],...(map.json에서 kakao 있는 것)]; window.__runK(4); 'started'`.
3. `window.__stK.phase==="done"` 확인 후 `window.__txtK()` 결과를 `kakao.txt`로 저장.

## 3. 상품리스트 반영
1. ArtifactData `get`(collection `admin`, doc_id `catalog`, out_dir 임시폴더) → version 기록.
2. `python3 tools/stock/merge.py <catalog.json> s29.txt kakao.txt new_catalog.json` (출력 = 상품별 변경 요약).
3. ArtifactData `set`(admin/catalog, file_path=new_catalog.json, if_version=1의 version).
   - 판정: 한 곳이라도 구매 가능 → 구매 가능. 수량은 29CM 최대 구매수량, 카카오에서만 가능하면 1.
   - 새 컬러는 추가하되 콜라보·한정 컬렉션은 제외(merge.py가 처리).
   - 결과 표기: `X`=판매종료 확인(29CM 판매종료 주소로 이동 / 카카오 "판매가 종료되었어요"), `E`=조회 실패.
     실패한 상품은 스캔 스크립트가 대기 시간 2배로 한 번 더 조회한다(phase `retry`).
   - 판매종료가 확인된 상품(조회된 곳 모두 X)은 모든 컬러를 품절(재고 0)로 바꾼다.
   - 조회 실패(E)가 끼어 있으면 품절로 바꾸지 않는다: 두 곳 다 정보가 없으면 기존 값 유지,
     한 곳만 조회됐으면 구매가능→품절 전환만 보류(가능 전환·수량·새 컬러는 반영).
   - 한 사이트에서 실패가 20%를 넘으면 화면이 바뀐 것으로 보고 그 사이트 결과를 통째로 쓰지 않는다.
     merge.py가 `⚠` 경고 줄을 맨 위에 출력한다. (모두 merge.py가 처리)

## 4. 공개페이지 반영
`PUBLISH.md` 절차를 그대로 따른다(커밋 메시지 예: `재고 반영 (스탠리 52종, 12/03)`).

## 5. 알림
끝나면 짧게 요약: 걸린 시간, 품절로 바뀐 컬러 수·주요 품절(구매가능→품절), 새로 생긴 컬러,
판매종료 확인으로 품절 처리한 상품, 조회 실패로 기존 값을 유지한 상품(따로 적기).
merge.py에 `⚠` 경고가 있으면 알림 첫 문장에 "29CM(또는 카카오) 화면이 바뀐 것 같다"고 적는다.
