# 블러블러 판매내역 자동 업로드 (매일 아침)

집 PC의 윈도우 작업 스케줄러가 평일 07:20에 `블러블러_판매수집.py --auto` 를 실행해서
`C:\Users\USER\Downloads\블러블러_판매_자동.csv` (최근 14일 결제건)를 만들어 둔다.
예약 작업은 아래 순서로 그 파일을 관리자 DB에 합친다.

0. 오늘(한국시간) 날짜가 `tools/store/holidays.txt` 에 있으면 아무것도 하지 말고 "공휴일이라 오늘은 건너뛰었어요"라고만 보고하고 끝낸다.

1. device_stage_files 로 위 CSV를 이 세션에 가져온다. 파일이 없거나 수정 시각이 오늘(한국시간)이 아니면
   아무것도 바꾸지 말고 "오늘 판매수집 파일이 없어요(PC 작업 스케줄러 확인 필요)"라고만 보고하고 끝낸다.
2. 임시 폴더(저장소 밖)에 관리자 DB 문서를 받는다: admin/catalog, admin/costs, admin/settings, admin/storemap,
   그리고 CSV에 들어 있는 달마다 admin/erp/store/<YYYY-MM> (없으면 건너뜀, 있으면 version 기록).
3. `python3 tools/store/merge_sales.py catalog.json costs.json settings.json storemap.json 판매.csv <기존문서폴더> <출력폴더>`
4. 출력폴더의 <YYYY-MM>.json 마다 admin/erp/store/<YYYY-MM> 에 set (기존 문서가 있었으면 그 version 을 if_version 으로).
5. 판매·원가 데이터는 절대 저장소에 넣지 않는다(커밋 금지). 이 절차는 저장소 파일을 바꾸지 않는다.
