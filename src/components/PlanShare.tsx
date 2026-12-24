'use client';

import { useState, type ReactNode } from 'react';
import { getCity } from '@/lib/destinations';
import { budgetNote, computePlan, planCsv, planMarkdown, planName, planPath, planText, planTsv, type PlanState } from '@/lib/plan';
import { newTripHref } from '@/lib/trips/address';
import { track } from '@/lib/usage/client';
import { inAppBrowser } from '@/lib/usage/values';

const SITE = 'https://www.tripbudget.my';
const KAKAO_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;

type KakaoSDK = {
  isInitialized: () => boolean;
  init: (k: string) => void;
  Share: { sendDefault: (o: unknown) => void };
};

function loadKakao(): Promise<KakaoSDK | null> {
  if (!KAKAO_KEY) return Promise.resolve(null);
  const w = window as unknown as { Kakao?: KakaoSDK };
  const ready = () => {
    try {
      if (w.Kakao && !w.Kakao.isInitialized()) w.Kakao.init(KAKAO_KEY as string);
      return w.Kakao ?? null;
    } catch {
      return null;
    }
  };
  if (w.Kakao) return Promise.resolve(ready());
  return new Promise(resolve => {
    const s = document.createElement('script');
    s.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js';
    s.crossOrigin = 'anonymous';
    s.onload = () => resolve(ready());
    s.onerror = () => { s.remove(); resolve(null); };
    document.head.appendChild(s);
    // A blocker may swallow the script without an error.
    window.setTimeout(() => resolve(ready()), 4000);
  });
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed'; // so that the page does not jump
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* not allowed either */ }
    ta.remove();
    return ok;
  }
}

function noteShare(action: string) {
  track('plan_share', action);
  const g = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
  g?.('event', 'plan_share', { method: action });
}

interface Message {
  text: string;
  /** the copied text went nowhere: show it, so that it can be copied by hand */
  byHand?: string;
  next?: { label: string; href: string };
}

export default function PlanShare({ plan }: { plan: PlanState }) {
  const [message, setMessage] = useState<(Message & { path: string }) | null>(null);
  const path = planPath(plan);
  const url = SITE + path;
  // What was copied belongs to the plan of that moment.
  const shown = message?.path === path ? message : null;
  const say = (m: Message) => setMessage({ ...m, path });

  const t = computePlan(plan);
  const manwon = (n: number) => `${Math.round(n / 10_000).toLocaleString('ko-KR')}만원`;
  const title = `${planName(plan)} 여행 예산 ${manwon(t.total)}`;
  const desc = [`1인 ${manwon(t.perPerson)}`, `항공 ${manwon(t.flight)}`, `숙소 ${manwon(t.hotel)}`, `식비 ${manwon(t.food)}`, budgetNote(plan)].filter(Boolean).join(' · ');

  const copied = async (text: string, done: Message) => {
    if (await copy(text)) say(done);
    else say({ text: '브라우저가 복사를 막았어요. 아래 내용을 길게 눌러 복사해 주세요.', byHand: text });
  };

  const shareKakao = async () => {
    noteShare('kakao');
    const k = await loadKakao();
    if (k) {
      try {
        k.Share.sendDefault({
          objectType: 'feed',
          content: { title, description: desc, imageUrl: `${SITE}/api/og/plan?${planPath(plan, { memos: false }).split('?')[1]}`, link: { mobileWebUrl: url, webUrl: url } },
          buttons: [{ title: '예산 같이 보기', link: { mobileWebUrl: url, webUrl: url } }],
        });
        return;
      } catch { /* share another way */ }
    }
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: desc, url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // changed their mind
      }
    }
    await copied(planText(plan, url), { text: '계획을 글로 복사했어요. 카카오톡 대화방에 붙여넣어 주세요.' });
  };

  const downloadCsv = () => {
    noteShare('csv');
    if (inAppBrowser(navigator.userAgent)) {
      void copied(url, { text: '이 앱 안에서는 파일을 받을 수 없어요. 복사한 링크를 크롬이나 사파리에서 열어 주세요.' });
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([planCsv(plan)], { type: 'text/csv;charset=utf-8' }));
    a.download = `${getCity(plan.city)?.nameKR ?? plan.city}_${plan.nights}박${plan.nights + 1}일_예산.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    say({ text: '엑셀에서 열 수 있는 CSV 파일을 저장했어요.' });
  };

  const act = (name: string, run: () => void) => () => { noteShare(name); run(); };
  const city = getCity(plan.city);
  return (
    <section id="plan-share" aria-label="공유하고 내보내기" className="scroll-mt-28 space-y-3 rounded-2xl border border-slate-700/60 bg-slate-800 p-4">
      <h2 className="text-xs font-semibold text-slate-100">👥 친구와 같이 보기 · 내보내기</h2>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={shareKakao} className="col-span-2 rounded-xl bg-[#FEE500] py-3 text-sm font-bold text-[#191919] hover:bg-[#fada0a]">
          💬 카카오톡으로 공유
        </button>
        <Button onClick={act('link', () => copied(url, { text: '링크를 복사했어요. 받은 사람도 지금 화면 그대로 볼 수 있어요.' }))}>🔗 링크 복사</Button>
        <Button onClick={act('text', () => copied(planText(plan, url), { text: '금액과 메모를 글로 복사했어요. 채팅방에 붙여넣어 주세요.' }))}>📄 글로 복사</Button>
        <Button onClick={downloadCsv}>⬇️ 엑셀(CSV)</Button>
        <Button onClick={act('sheets', () => copied(planTsv(plan), { text: '표를 복사했어요. 새 시트를 열고 첫 칸에 붙여넣어 주세요.', next: { label: '구글 시트 새로 열기', href: 'https://sheets.new' } }))}>📊 구글 시트로</Button>
        <Button wide onClick={act('notion', () => copied(planMarkdown(plan, url), { text: '일정표를 복사했어요. 노션 새 페이지에 붙여넣으면 표로 바뀌어요.', next: { label: '노션 새 페이지 열기', href: 'https://www.notion.so/new' } }))}>📝 노션으로</Button>
      </div>
      <div role="status">
        {shown && (
          <div className="space-y-2 rounded-xl border border-emerald-700/50 bg-emerald-900/20 px-3 py-2.5">
            <p className="text-xs leading-relaxed text-emerald-100">{shown.text}</p>
            {shown.byHand && (
              <textarea readOnly aria-label="복사할 내용" rows={4} value={shown.byHand} onFocus={e => e.target.select()} className="w-full rounded-lg border border-slate-600 bg-slate-900/60 p-2 text-[11px] text-slate-100" />
            )}
            {shown.next && (
              <a href={shown.next.href} target="_blank" rel="noopener" className="inline-block rounded-lg border border-emerald-500/60 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-600/30">{shown.next.label} →</a>
            )}
          </div>
        )}
      </div>
      <p className="text-[11px] leading-relaxed text-slate-400">계획은 링크 안에 들어 있어요. 로그인 없이 열리고, 메모도 링크를 받은 사람에게 보여요.</p>
      {city && (
        <a
          data-u="trip_new" data-v="plan"
          href={newTripHref({ country: city.countryCode, city: city.nameKR, nights: plan.nights, start: plan.depart, budget: plan.budget })}
          className="block rounded-xl border border-indigo-500/70 px-3 py-2.5 text-center text-xs font-semibold text-indigo-100 hover:bg-indigo-600/30"
        >
          🗓️ 이 조건으로 하루하루 일정 짜기 →
        </a>
      )}
    </section>
  );
}

function Button({ wide = false, onClick, children }: { wide?: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} className={`rounded-xl bg-slate-700 py-2.5 text-xs text-slate-100 hover:bg-slate-600 ${wide ? 'col-span-2' : ''}`}>{children}</button>;
}
