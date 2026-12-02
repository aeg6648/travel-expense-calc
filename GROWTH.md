# TRIP-B 성장 기능 (2026-11-17)

## 1. 실시간 최저가 (항공·숙소·투어)
- `src/lib/live/mrt.ts` — 마이리얼트립 공개 MCP 엔드포인트(키 불필요)로 실시간 국제선 검색, 최저가 캘린더, 숙소, 투어를 조회.
- `GET /api/live-deals?city=bangkok&nights=4&adults=1&budget=1500000&depart=2026-12-10`
- 화면: `src/components/LiveDeals.tsx` (예산으로 찾기, 국가 페이지, SEO 랜딩, /plan 에 노출)
- 날씨: Open-Meteo (키 불필요)

## 2. 시즌 문구 자동 변경
- `src/lib/season.ts` — 월별(KST) 헤드라인·추천 도시·피할 곳·경고 문구.
- 홈 `SeasonStrip`, 사이드 패널 경고, 예산 결과 "지금 제철" 배지, `/season/[month]` 에서 사용.

## 3. 예산 시뮬레이터 + 공유/내보내기
- `/plan?c=bangkok&n=4&a=2&b=1500000` — 항공 등급·숙소·하루 식비·일자별 쇼핑을 슬라이더로 조정, URL 에 상태 저장.
- 카카오톡 공유: `NEXT_PUBLIC_KAKAO_JS_KEY` 가 있으면 카카오 SDK 피드 공유, 없으면 OS 공유 시트/링크 복사.
- CSV, 구글 시트(TSV 복사 + sheets.new), 노션(마크다운 복사 + notion.so/new).
- 공유 미리보기 이미지: `/api/og/plan?...`

## 4. 프로그래매틱 SEO (약 480 페이지)
- `/cost/{도시}-{N}n{N+1}d` (2~6박) · `/cost/{도시}-2people` · `/cost` 허브
- `/budget/{만원}` · `/budget/{만원}-{N}n{N+1}d`
- `/season/{1-12}`
- `src/app/sitemap.ts` 가 전부 포함 (기존 public/sitemap.xml 대체)

## 5. 제휴 링크
- 모든 예약 버튼은 `/go?u=...&s=위치` 를 거쳐 나감 (클릭 로그 = Vercel 로그 `evt: outbound`).
- 환경변수(Vercel → Settings → Environment Variables):
  - `MYREALTRIP_API_KEY` — 마이리얼트립 마케팅 파트너 Open API 키. 있으면 링크가 자동으로 MyLink(수수료 추적)로 바뀜.
  - `KLOOK_AID` — 클룩 어필리에이트 aid
  - `AGODA_CID` — 아고다 cid
  - `TRIPCOM_ALLIANCE_ID`, `TRIPCOM_SID` — 트립닷컴
  - `NEXT_PUBLIC_KAKAO_JS_KEY` — 카카오 JavaScript 키 (도메인 www.tripbudget.my 등록 필요)

## 6. 2026-11-17 2차 업데이트
- 더미 제거: 커뮤니티 시드 글 20개(프로덕션 Redis) 삭제, 시드 기능·API 삭제, 가짜 블로그 후기 데이터(blogData) 전부 제거,
  유명인 여행 패널(검증 불가 내용) 제거 → 이번 달 추천 패널(SeasonPanel)로 교체, 추천 코스의 가짜 좋아요 수 제거.
- 최신화: 가이드 4개 전면 개정(11/17 실시간 운임·11/16 환율·2027 공휴일), 2027 설/추석·노동절·제헌절 반영,
  환율 폴백 갱신, 공지·메타데이터·FAQ 교체, 유럽 EES/ETIAS 안내 갱신.
- 실시간 조회 보호: MyRealTrip MCP는 분당 호출 제한이 빡빡함(약 5회/분에서 RATE_LIMITED 확인).
  → Redis 공유 캐시(src/lib/live/cache.ts, 항공 2h·숙소 3h·투어 24h, 최대 72h stale 제공), 429 시 65초 차단,
  봇 UA 차단, LiveDeals는 화면에 보일 때만 호출.
- MCP 서버: https://www.tripbudget.my/api/mcp (도구 7개, 안내 /mcp). 레지스트리 등록용 server.json.
- 외국인용 한국 여행 경비: /en/korea, /ja/korea, /zh/korea 계산기 + /en/korea-trip-cost/{city}-{days}-days-from-{country} 144페이지.
  데이터: 참가격(2026.9 서울 외식비), 서울 지하철 1,550원, K-ETA 면제 2026-12-31까지, 즉시환급 한도, MRT 숙소 스냅샷.
