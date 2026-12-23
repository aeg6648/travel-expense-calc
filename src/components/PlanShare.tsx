'use client';

import { useState } from 'react';
import { computePlan, encodePlan, planCsv, planMarkdown, planTsv, type PlanState } from '@/lib/plan';
import { getCity } from '@/lib/destinations';
import { track } from '@/lib/usage/client';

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
  if (w.Kakao) {
    if (!w.Kakao.isInitialized()) w.Kakao.init(KAKAO_KEY as string);
    return Promise.resolve(w.Kakao);
  }
  return new Promise(resolve => {
    const s = document.createElement('script');
    s.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js';
    s.crossOrigin = 'anonymous';
    s.onload = () => {
      const k = (window as unknown as { Kakao?: KakaoSDK }).Kakao;
      if (k && !k.isInitialized()) k.init(KAKAO_KEY as string);
      resolve(k ?? null);
    };
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

function noteShare(action: string) {
  track('plan_share', action);
  const g = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
  g?.('event', 'plan_share', { method: action });
}

export default function PlanShare({ plan }: { plan: PlanState }) {
  const [toast, setToast] = useState<string | null>(null);
  const city = getCity(plan.city);
  const t = computePlan(plan);
  const url = `${SITE}/plan?${encodePlan(plan)}`;
  const title = `${city?.nameKR ?? ''} ${plan.nights}박 ${plan.nights + 1}일 ${plan.adults}명 여행 예산 ${Math.round(t.total / 10000).toLocaleString('ko-KR')}만원`;
  const desc = `1인 ${Math.round(t.perPerson / 10000).toLocaleString('ko-KR')}만원 · 항공 ${Math.round(t.flight / 10000)}만 · 숙소 ${Math.round(t.hotel / 10000)}만 · 식비 ${Math.round(t.food / 10000)}만. 같이 조정해 보자!`;

  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 3500);
  };

  const shareKakao = async () => {
    noteShare('kakao');
    const k = await loadKakao();
    if (k) {
      k.Share.sendDefault({
        objectType: 'feed',
        content: {
          title,
          description: desc,
          imageUrl: `${SITE}/api/og/plan?${encodePlan(plan)}`,
          link: { mobileWebUrl: url, webUrl: url },
        },
        buttons: [{ title: '예산 같이 보기', link: { mobileWebUrl: url, webUrl: url } }],
      });
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: desc, url });
        return;
      } catch { /* cancelled */ }
    }
    if (await copy(`${title}\n${desc}\n${url}`)) say('링크를 복사했어요. 카카오톡 대화방에 붙여넣기 하세요.');
  };

  const copyLink = async () => {
    noteShare('link');
    if (await copy(url)) say('공유 링크를 복사했어요.');
  };

  const downloadCsv = () => {
    noteShare('csv');
    const blob = new Blob([planCsv(plan)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tripbudget-${plan.city}-${plan.nights}n.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const toSheets = async () => {
    noteShare('sheets');
    const ok = await copy(planTsv(plan));
    window.open('https://sheets.new', '_blank', 'noopener');
    if (ok) say('표를 복사했어요. 새 구글 시트 A1 칸에서 Ctrl+V(⌘+V) 하세요.');
  };

  const toNotion = async () => {
    noteShare('notion');
    const ok = await copy(planMarkdown(plan, url));
    window.open('https://www.notion.so/new', '_blank', 'noopener');
    if (ok) say('노션 템플릿을 복사했어요. 새 페이지에 붙여넣으면 표로 바뀌어요.');
  };

  return (
    <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700/60 space-y-3">
      <p className="text-xs font-semibold text-slate-200">👥 동행자와 공유 · 내보내기</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={shareKakao} className="col-span-2 py-2.5 rounded-xl bg-[#FEE500] hover:bg-[#fada0a] text-[#191919] text-sm font-bold">
          💬 카카오톡으로 공유
        </button>
        <button type="button" onClick={copyLink} className="py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs text-slate-100">🔗 링크 복사</button>
        <button type="button" onClick={downloadCsv} className="py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs text-slate-100">⬇️ 엑셀(CSV)</button>
        <button type="button" onClick={toSheets} className="py-2 rounded-xl bg-emerald-700/70 hover:bg-emerald-600 text-xs text-white">📊 구글 시트로</button>
        <button type="button" onClick={toNotion} className="py-2 rounded-xl bg-slate-100 hover:bg-white text-xs text-slate-900">📝 노션 템플릿</button>
      </div>
      <p className="text-[10px] text-slate-500">링크를 받은 사람이 열면 지금 조정한 예산·코스가 그대로 보여요. 로그인 필요 없어요.</p>
      {toast && <p className="text-[11px] text-emerald-300">{toast}</p>}
    </div>
  );
}
