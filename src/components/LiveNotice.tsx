import type { LiveState } from '@/lib/live/types';

interface Props {
  /** 'down' also stands for "our own server did not answer" */
  state: Exclude<LiveState, 'ok'>;
  /** with its particle: "항공권을", "숙소를" */
  what: string;
  /** what to say when there is really nothing for this trip */
  none: string;
  /** seconds until the page tries again by itself */
  retryIn: number | null;
  loading: boolean;
  onRetry: () => void;
}

/** Why a list of prices is empty. "Nothing found" and "could not ask" must never look the same. */
export default function LiveNotice({ state, what, none, retryIn, loading, onRetry }: Props) {
  const again = state === 'busy' || state === 'down';
  const text = {
    none,
    early: '아직 판매 전인 날짜예요. 출발이 가까워지면 여기에 나와요.',
    busy: retryIn === null ? `조회가 몰려서 ${what} 불러오지 못했어요.` : `조회가 몰려 있어요. ${retryIn}초쯤 뒤에 ${what} 한 번 더 찾아볼게요.`,
    down: `지금은 ${what} 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.`,
  }[state];
  return (
    <div role="status" data-nosnippet="" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border border-slate-700/60 bg-slate-800/50 px-3 py-2.5">
      <p className="text-xs leading-relaxed text-slate-300">{text}</p>
      {again && (
        <button
          type="button" data-u="live_retry" onClick={onRetry} disabled={loading}
          className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-indigo-400 disabled:opacity-60"
        >
          {loading ? '불러오는 중' : '다시 시도'}
        </button>
      )}
    </div>
  );
}
