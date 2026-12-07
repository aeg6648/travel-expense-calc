// llms.txt — a short map of the site for AI assistants and crawlers.

import { TOOLS } from '@/lib/mcp-tools';
import { CITIES } from '@/lib/destinations';

export const dynamic = 'force-static';
export const revalidate = 86400;

export function GET() {
  const S = 'https://www.tripbudget.my';
  const popular = CITIES.filter(c => c.popular).map(c => `- [${c.nameKR} (${c.nameEn}) 3박4일 경비](${S}/cost/${c.slug}-3n4d)`).join('\n');
  const body = `# TRIP-B (트립비) — 해외여행 경비 계산·실시간 최저가

> 한국인 여행자를 위한 여행 예산 서비스. 예산으로 갈 수 있는 여행지 찾기, 도시별 경비(항공·숙소·식비·교통), 마이리얼트립 실시간 항공권·숙소 최저가, 예산 시뮬레이터, 월별 추천, 연예인·예능 여행지, 외국인용 한국 여행 경비 계산기를 제공합니다. 가격 단위는 원(KRW).

## AI에서 바로 쓰기
- MCP 서버 (인증 없음, Streamable HTTP): ${S}/api/mcp
- REST API (GPT Actions·함수 호출용): ${S}/openapi.json
- 연결 안내: ${S}/mcp

## 도구
${TOOLS.map(t => `- ${t.name}: ${t.description}`).join('\n')}

## 주요 페이지
- [예산 시뮬레이터](${S}/plan)
- [도시별 여행 경비](${S}/cost)
- [완성 일정: 오사카·도쿄·타이베이·다낭 3박 4일 (시간표·입장료·교통비, 출처 포함)](${S}/course)
- [100만원 해외여행 추천](${S}/budget/100)
- [이번 달 해외여행 추천](${S}/season/${new Date().getMonth() + 1})
- [연예인·예능 여행지 2026](${S}/trending)
- [Korea trip cost calculator (EN)](${S}/en/korea) · [日本語](${S}/ja/korea) · [中文](${S}/zh/korea)

## 인기 도시
${popular}

## 데이터 출처와 한계
- 항공·숙소·투어: 마이리얼트립 실시간 조회(2~3시간 캐시). 예약 시 가격이 달라질 수 있음.
- 식비·교통·쇼핑: 국가별 물가 기반 추정치. 한국 외식비는 한국소비자원 참가격(2026.9) 기준.
- 환율: open.er-api.com 매시간 갱신.
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, s-maxage=86400' } });
}
