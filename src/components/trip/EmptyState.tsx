'use client';

const EXAMPLE: [time: string, icon: string, title: string][] = [
  ['09:30', '🎯', '오사카성 천수각'],
  ['12:30', '🍽️', '구로몬시장 점심'],
  ['15:00', '🎯', '쓰텐카쿠 전망대'],
  ['17:30', '🎯', '하루카스 300 야경'],
];

/** What a visitor without trips sees: what the planner does and three ways in. */
export default function EmptyState({ onNew, onAI, onPlans }: { onNew: () => void; onAI: () => void; onPlans: () => void }) {
  const ways = [
    { icon: '✏️', title: '새 여행 만들기', text: '나라와 날짜만 고르면 하루하루 채워 넣을 수 있어요.', run: onNew, u: 'trip_new', v: undefined, cls: 'border-indigo-400/70 bg-indigo-600/25 hover:bg-indigo-600/40' },
    { icon: '✨', title: 'AI로 코스 받기', text: '원하는 여행을 말하면 코스 3개를 짜서 보여 줘요.', run: onAI, u: 'ai_open', v: 'empty', cls: 'border-fuchsia-500/60 bg-fuchsia-900/20 hover:bg-fuchsia-900/35' },
    { icon: '📥', title: '완성 일정 가져오기', text: '요금까지 확인해 둔 오사카·도쿄·타이베이·다낭 3박 4일이에요.', run: onPlans, u: 'trip_plans', v: 'empty', cls: 'border-emerald-600/60 bg-emerald-900/20 hover:bg-emerald-900/35' },
  ];
  return (
    <section className="rounded-2xl border border-slate-700/60 bg-slate-800/60 p-5 sm:p-7">
      <div className="grid gap-6 lg:grid-cols-[1fr_300px] lg:items-center">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white break-keep">내 여행 일정, 로그인 없이 바로 짜 보세요</h2>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed break-keep">날짜별 코스, 비용 합계, 지도, 짐 목록을 한곳에 모으고 링크 하나로 친구에게 보여 줄 수 있어요.</p>
          <ul className="mt-5 grid gap-3">
            {ways.map(w => (
              <li key={w.title}>
                <button type="button" data-u={w.u} data-v={w.v} onClick={w.run} className={`w-full flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${w.cls}`}>
                  <span className="text-2xl" aria-hidden>{w.icon}</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-white">{w.title}</span>
                    <span className="block mt-0.5 text-xs text-slate-300 leading-relaxed break-keep">{w.text}</span>
                  </span>
                  <span className="ml-auto text-slate-300" aria-hidden>→</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <figure className="hidden sm:block rounded-xl border border-slate-700 bg-slate-900/70 p-4">
          <figcaption className="text-xs text-slate-300">이렇게 정리돼요 · 오사카 둘째 날</figcaption>
          <ol className="mt-3 space-y-2">
            {EXAMPLE.map(([time, icon, title]) => (
              <li key={time} className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-100">
                <span className="tabular-nums text-slate-300">{time}</span><span aria-hidden>{icon}</span>{title}
              </li>
            ))}
          </ol>
        </figure>
      </div>
    </section>
  );
}
