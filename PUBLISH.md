# 공개페이지 반영 절차

이 저장소는 거래처용 공개 상품리스트(GitHub Pages)다. 원본은 관리자용 claude.ai 아티팩트
**https://claude.ai/artifact/CXk5jwa35PVEDwjcHarJDJ** 이고, 이 저장소의 파일은 직접 고치지 않는다.

1. Artifact 도구 `read`로 위 아티팩트를 읽는다(path=`index.html`). 결과에 적힌 저장 경로(전체 HTML)를 쓴다.
   - 상품리스트 원본은 HTML이 아니라 아티팩트 데이터베이스에 있다. ArtifactData `get`(url=위 아티팩트,
     collection=`admin`, doc_id=`catalog`, out_dir=임시 폴더)로 받아 `admin/catalog.json` 파일 경로를 쓴다.
2. `node tools/publish.js <저장된 HTML 경로> <저장소 경로> <catalog.json 경로>` 실행.
   - `index.html`을 새로 만들고, 필요한 사진 중 저장소에 없는 asset id를 `.publish-missing.json`에 적는다.
   - 출력의 `unused`는 더 이상 쓰지 않는 사진 → `git rm img/<id>.jpg`.
3. `.publish-missing.json`의 각 id마다 Artifact `read`(url=위 아티팩트, path=<id>)로 사진을 받아
   `python3 tools/convert_img.py <받은 파일> img/<id>.jpg` 로 변환한다.
4. `git status`로 변경이 없으면 커밋하지 않는다. 있으면 커밋 후 `git push origin HEAD:main`.
   커밋 메시지 예: `공개페이지 반영 (상품 145종, 사진 +3/-1)`
   - 푸시가 끝났거나 변경이 없었으면, 2단계 출력의 `hash`를 반영 완료로 기록한다:
     ArtifactData `get`(collection=`admin`, doc_id=`pub`)로 version을 읽고, `set`으로
     `{"synced":"<hash>","syncedAt":"<ISO 시각>"}`을 쓴다(if_version 지정, 문서가 없으면 생략).
     관리자 화면 [공개페이지 반영] 버튼의 빨간 점이 이 값으로 꺼진다.
5. 매입원가·마진·블러블러 판매가 등 관리자 정보는 절대 이 저장소에 넣지 않는다.
   - 페이지의 `publicData()`가 허용된 항목(상품 기본 정보·공급가·정가·사진, 회사 연락처)만 골라 공개용 데이터를 만든다.
   - `publish.js`가 한 번 더 허용 목록(ALLOW)과 대조해서, 처음 보는 항목이 있거나 관리자 값이 보이면 올리지 않고 멈춘다.
   - 멈췄다면 push 하지 말고, 어떤 항목인지 사용자에게 보고해서 공개해도 되는지 확인받은 뒤에만 ALLOW에 추가한다.
