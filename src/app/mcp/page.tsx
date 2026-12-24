import type { Metadata } from 'next';
import SeoShell from '@/components/SeoShell';
import CopyButton from '@/components/CopyButton';
import { TOOLS } from '@/lib/mcp-tools';
import { OG_IMAGES } from '@/lib/og';

const MCP = 'https://www.tripbudget.my/api/mcp';
const OPENAPI = 'https://www.tripbudget.my/openapi.json';

const title = 'ChatGPT·Claude·Gemini에 트립비 연결하기 (MCP·API) | 트립비';
const description = '키 없이 바로 연결. Claude 커넥터, ChatGPT(개발자 모드·GPTs), Gemini CLI, Cursor·VS Code 원클릭 설치. "100만원으로 갈 수 있는 곳", "방콕 실시간 최저가"를 AI에게 물어보세요.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: 'https://www.tripbudget.my/mcp' },
  openGraph: { images: OG_IMAGES, title, description, url: 'https://www.tripbudget.my/mcp', type: 'website', locale: 'ko_KR', siteName: 'TRIP-B' },
};

const GPT_INSTRUCTIONS = `너는 트립비(TRIP-B) 여행 예산 도우미다.
- "X원으로 어디 갈 수 있어?" → find_destinations_by_budget
- 도시별 경비 → estimate_trip_cost, 도시끼리 비교 → compare_destinations
- 오늘 실제 가격 → get_live_deals (한 번에 한 도시)
- 항공권이 가장 싼 날짜 → find_cheapest_dates, 그 날짜의 날씨·축제·연휴 → check_trip_dates
- 이번 달 추천 → get_seasonal_recommendations, 연예인 여행지 → get_celebrity_trips
- 일행과 공유할 계획 → create_budget_plan 의 url 을 꼭 보여준다
- 외국인의 한국 여행 경비 → korea_trip_cost
가격은 원(KRW)으로, 조회 시각과 링크를 함께 보여준다. 추정 경비, 날짜별 예상 최저가, 실시간 가격(get_live_deals)을 구분해서 말한다.`;

function Code({ text }: { text: string }) {
  return (
    <div className="relative">
      <pre className="bg-slate-950 border border-slate-800 rounded-xl p-4 pr-16 text-xs text-slate-200 overflow-x-auto whitespace-pre-wrap break-all">{text}</pre>
      <div className="absolute top-2 right-2"><CopyButton text={text} /></div>
    </div>
  );
}

function Card({ title, badge, children }: { title: string; badge?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-5 space-y-3">
      <h2 className="font-bold flex items-center gap-2">{title}{badge && <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-900/50 text-emerald-300 border border-emerald-700/50">{badge}</span>}</h2>
      {children}
    </div>
  );
}

export default function McpPage() {
  const cursorLink = `cursor://anysphere.cursor-deeplink/mcp/install?name=tripb&config=${Buffer.from(JSON.stringify({ url: MCP })).toString('base64')}`;
  const vscodeLink = `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: 'tripb', type: 'http', url: MCP }))}`;
  return (
    <SeoShell crumbs={[{ href: '/mcp', label: 'AI 연결' }]}>
      <article className="space-y-8">
        <header className="space-y-3">
          <p className="text-[11px] font-semibold tracking-widest text-indigo-300">CONNECT YOUR AI</p>
          <h1 className="text-3xl sm:text-4xl font-black">ChatGPT·Claude·Gemini에 트립비 연결하기</h1>
          <p className="text-slate-300 max-w-3xl">
            가입·API 키 없이 연결돼요. 연결하면 AI가 트립비의 여행 경비 데이터와 마이리얼트립 실시간 항공권·숙소 가격을 직접 조회해서 답해요.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div className="rounded-xl border border-indigo-600/60 bg-indigo-950/40 px-4 py-3">
              <p className="text-[11px] text-indigo-200">MCP 서버 URL</p>
              <div className="flex items-center justify-between gap-2"><code className="text-sm text-white break-all">{MCP}</code><CopyButton text={MCP} /></div>
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3">
              <p className="text-[11px] text-slate-400">OpenAPI (GPTs Actions·함수 호출)</p>
              <div className="flex items-center justify-between gap-2"><code className="text-sm text-white break-all">{OPENAPI}</code><CopyButton text={OPENAPI} /></div>
            </div>
          </div>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card title="Claude (웹·데스크톱·모바일)" badge="추천">
            <ol className="text-sm text-slate-300 list-decimal pl-5 space-y-1">
              <li>claude.ai → 설정 → <b>커넥터</b></li>
              <li><b>커스텀 커넥터 추가</b> → 이름 <code>TRIP-B</code>, URL에 MCP 서버 URL 붙여넣기</li>
              <li>대화창의 도구 메뉴에서 TRIP-B를 켜고 질문</li>
            </ol>
          </Card>
          <Card title="ChatGPT · 커넥터(MCP)">
            <ol className="text-sm text-slate-300 list-decimal pl-5 space-y-1">
              <li>설정 → <b>앱 및 커넥터</b> → 고급 설정 → <b>개발자 모드</b> 켜기</li>
              <li><b>만들기</b> → MCP 서버 URL 입력, 인증은 <b>없음</b></li>
              <li>새 대화에서 + 버튼 → 개발자 모드 → TRIP-B 선택</li>
            </ol>
          </Card>
          <Card title="ChatGPT · 나만의 GPT (GPTs)">
            <ol className="text-sm text-slate-300 list-decimal pl-5 space-y-1">
              <li>GPT 만들기 → 구성 → <b>작업(Actions) 만들기</b></li>
              <li><b>URL에서 가져오기</b>에 OpenAPI 주소 입력, 인증 없음</li>
              <li>지침(Instructions)에 아래 내용 붙여넣기</li>
            </ol>
            <Code text={GPT_INSTRUCTIONS} />
          </Card>
          <Card title="Gemini CLI">
            <p className="text-sm text-slate-300"><code>~/.gemini/settings.json</code> 에 추가</p>
            <Code text={JSON.stringify({ mcpServers: { tripb: { httpUrl: MCP } } }, null, 2)} />
          </Card>
          <Card title="Claude Code">
            <Code text={`claude mcp add --transport http tripb ${MCP}`} />
          </Card>
          <Card title="Cursor · VS Code" badge="원클릭">
            <div className="flex flex-wrap gap-2">
              <a href={cursorLink} data-u="mcp_install" data-v="cursor" className="px-3 py-2 rounded-lg bg-white text-slate-900 text-sm font-semibold">Cursor에 설치</a>
              <a href={vscodeLink} data-u="mcp_install" data-v="vscode" className="px-3 py-2 rounded-lg bg-sky-700 text-white text-sm font-semibold">VS Code에 설치</a>
            </div>
            <p className="text-xs text-slate-400">직접 넣으려면 mcp.json 에:</p>
            <Code text={JSON.stringify({ mcpServers: { tripb: { url: MCP } } }, null, 2)} />
          </Card>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">이렇게 물어보세요</h2>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
            {[
              '1인 100만원으로 4박 갈 수 있는 해외여행지 알려줘',
              '다음 달 둘째 주 방콕 4박, 오늘 기준 제일 싼 항공권이랑 숙소 찾아줘',
              '오사카, 후쿠오카, 타이베이 3박 경비 비교해줘',
              '다낭 3박 4일, 항공권이 제일 싼 날은 언제야?',
              '2월 4일부터 3박 삿포로 어때? 눈축제 볼 수 있어?',
              '이번 달에 가기 좋은 곳이랑 피해야 할 곳은?',
              '요즘 연예인들이 다녀온 여행지 알려줘',
              '오사카 3박 2명 예산 시뮬레이터 링크 만들어서 친구한테 보낼게',
              'How much is a 5-day Seoul trip from Japan for two people?',
            ].map(q => <li key={q} className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-slate-200">“{q}”</li>)}
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">제공하는 도구 ({TOOLS.length}개)</h2>
          <div className="space-y-2">
            {TOOLS.map(t => (
              <div key={t.name} className="rounded-xl border border-slate-800 bg-slate-800/40 p-4">
                <p className="font-mono text-sm text-indigo-200">{t.name} <span className="block sm:inline text-xs text-slate-400">GET /api/v1/{t.name}</span></p>
                <p className="text-sm text-slate-300 mt-1">{t.ko}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="text-xs text-slate-400 space-y-1">
          <p>· AI 검색(ChatGPT 검색, Perplexity, Gemini 등)이 사이트를 이해하도록 <a href="/llms.txt" className="underline">llms.txt</a>를 제공하고, AI 크롤러 접근을 허용해요.</p>
          <p>· 실시간 가격은 마이리얼트립에서 2~3시간마다 새로 조회해요. 날짜별 항공권은 마이리얼트립 요금 달력을 12시간마다 확인한 예상 최저가예요. 예약 링크는 트립비를 거쳐 열리고, 일부는 제휴 링크예요.</p>
          <p>· 모든 도구는 읽기 전용이에요. 누가 무엇을 물었는지는 저장하지 않고, 도구별로 하루에 몇 번 쓰였는지만 세요.</p>
        </section>
      </article>
    </SeoShell>
  );
}
