// Notices under the bell on the home page, newest first.
//
// To post one, add it at the top. The bell then shows its dot again to everyone
// until they open the list.

import Link from 'next/link';
import type { ReactNode } from 'react';

export interface Notice {
  /** YYYY-MM-DD, different for every notice. */
  date: string;
  title: string;
  lines: ReactNode[];
}

const LINK = 'text-indigo-300 underline';

export const NOTICES: Notice[] = [
  {
    date: '2026-12-25',
    title: '여행 경비를 실제로 조회한 요금으로 다시 계산했어요',
    lines: [
      <>항공권은 노선과 달마다, 숙소는 도시와 등급마다 조회한 요금을 써요. 식비·교통·쇼핑은 각 나라의 여행자 지출 조사로 계산해요.</>,
      <>그래서 전에 본 금액과 다를 수 있어요. 특히 혼자 묵는 숙소비는 실제 방값대로 잡아 전보다 높게 나와요.</>,
      <>도시마다 가장 싼 달은 <Link href="/season" className={LINK}>언제 갈까</Link>, 두세 도시의 경비는 <Link href="/compare" className={LINK}>도시 비교</Link>, 설·추석 항공권은 <Link href="/holiday" className={LINK}>연휴 항공권</Link>에서 볼 수 있어요.</>,
    ],
  },
  {
    date: '2026-12-24',
    title: '개인정보처리방침이 바뀌었어요',
    lines: [
      <>불편한 곳을 찾아 고치려고, 어떤 기능이 쓰이는지 기록하기 시작했어요.</>,
      <>기록에 이름, 이메일, 직접 적은 글은 넣지 않고 90일이 지나면 지워요. 원하지 않으면 <a href="/privacy#usage-off" className={LINK}>이용 기록을 끌 수 있어요</a>.</>,
      <>예전 방침에는 입력한 정보를 서버로 보내지 않는다고 적혀 있었지만, 일정 공유, AI 코스, 장소 검색에서는 보내고 있어요. 그래서 <a href="/privacy" className={LINK}>개인정보처리방침</a>을 실제 동작에 맞게 고쳤어요.</>,
    ],
  },
  {
    date: '2026-11-17',
    title: '실시간 최저가 · 예산 시뮬레이터 · AI 연결(MCP)',
    lines: [
      <>예산을 넣으면 오늘 기준 실시간 항공권·숙소 최저가가 바로 떠요.</>,
      <><a href="/plan" className={LINK}>예산 시뮬레이터</a>로 항공 등급·식비·쇼핑을 조정하고 카톡으로 공유하세요.</>,
      <>Claude·ChatGPT·Cursor에서 트립비를 쓸 수 있는 <a href="/mcp" className={LINK}>MCP 서버</a>를 공개했어요.</>,
      <>For visitors: <a href="/en/korea" className={LINK}>Korea trip cost calculator</a> (EN/日本語/中文).</>,
    ],
  },
];
