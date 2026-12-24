'use client';

import { useEffect, useMemo, useState } from 'react';
import CopyButton from '@/components/CopyButton';
import {
  FALLBACK_RATES, KCITIES, ORIGINS, SUBWAY_KRW, estimateKorea, fmtDate, fmtMoney, fmtTime, getOrigin, getKCity, won,
  type KStyle, type KLang,
} from '@/lib/korea';
import { airlineName } from '@/lib/airlines';
import { stayFacts } from '@/lib/korea-stay';
import { readableName } from '@/lib/romanize';
import { addDays } from '@/lib/days';
import type { KoreaLiveResponse, LiveBlock } from '@/lib/live/types';
import { useInView, useLive } from '@/lib/live/use-live';
import { goLink } from '@/lib/affiliate';
import { track, trackFailure } from '@/lib/usage/client';

interface Dict {
  from: string; city: string; nights: string; travelers: string; style: string;
  styles: Record<KStyle, string>; date: string; shopping: string;
  length: (nights: number) => string; people: (n: number) => string;
  total: string; perPerson: string; flight: string; hotel: (rooms: number, nights: number) => string; food: string;
  transport: string; activities: string; shoppingL: string; extras: string; extrasKeta: string;
  liveTitle: string; liveFor: (from: string, to: string) => string; liveShort: string; liveFlights: string; liveHotels: string;
  loading: string; noFlights: string; noHotels: string; early: string;
  lostAll: string; lostFlights: string; lostHotels: string; again: (seconds: number) => string; retry: string; retrying: string;
  checked: (time: string) => string; older: (time: string) => string; recent: string;
  compareFlights: string; moreHotels: string; activitiesLink: (city: string) => string;
  hotelNote: string; copyName: string; copied: string; copyFailed: string;
  entryTitle: string; entryExempt: string; entryKeta: string; entryVisa: string;
  moneyTitle: string; moneyTips: string[]; estimateNote: string;
  perNight: string; direct: string; stops: (n: number) => string; via: string; live: string; est: string;
}

const T: Record<KLang, Dict> = {
  en: {
    from: 'Flying from', city: 'Destination', nights: 'Length of trip', travelers: 'Travelers', style: 'Travel style',
    styles: { budget: 'Budget', standard: 'Comfort', luxury: 'Luxury' }, date: 'Departure date', shopping: 'Shopping per person per day',
    length: n => `${n} ${n === 1 ? 'night' : 'nights'}, ${n + 1} days`, people: n => (n === 1 ? '1 traveler' : `${n} travelers`),
    total: 'Estimated total', perPerson: 'per person', flight: 'Round-trip flights', hotel: (r, n) => `Hotel, ${r} ${r === 1 ? 'room' : 'rooms'} × ${n} ${n === 1 ? 'night' : 'nights'}`, food: 'Food',
    transport: 'Local transport and airport transfer', activities: 'Sights and activities', shoppingL: 'Shopping', extras: 'eSIM', extrasKeta: 'eSIM and K-ETA',
    liveTitle: 'Today’s prices', liveFor: (a, b) => `For ${a} to ${b}`, liveShort: 'Live prices cover up to 14 nights, so flights are shown for a 14-night trip.', liveFlights: 'Cheapest round-trip flights, per person', liveHotels: 'Cheapest hotels rated 4.0 or higher',
    loading: 'Checking flights and hotels. This can take 10 seconds.', noFlights: 'No fares found for these dates, so the total uses an estimate.', noHotels: 'No hotels found for these dates, so the total uses an estimate.',
    lostAll: 'Today’s prices could not be loaded, so the total uses estimates.', lostFlights: 'Today’s fares could not be loaded, so the total uses an estimate.', lostHotels: 'Hotel prices could not be loaded.',
    again: s => `Trying again in about ${s} seconds.`, retry: 'Try again', retrying: 'Checking',
    checked: time => `Checked ${time}`, older: time => `Prices could not be refreshed just now. These are from ${time}.`, recent: 'Recent', early: 'Prices for this date are not out yet, so the total uses an estimate.',
    compareFlights: 'Compare on Skyscanner', moreHotels: 'More hotels on Agoda', activitiesLink: c => `${c} tours and passes on Klook`,
    hotelNote: 'Hotel names are spelled in English letters. Copy the Korean name to search for it in a map app or show it to a taxi driver.', copyName: 'Copy Korean name', copied: 'Copied', copyFailed: 'Could not copy',
    entryTitle: 'Entry requirement', entryExempt: 'No K-ETA is needed for your passport until 31 Dec 2027. Check k-eta.go.kr before you fly.',
    entryKeta: 'You need a K-ETA before departure. The ₩10,000 fee is included above. Apply only at k-eta.go.kr.',
    entryVisa: 'Visa rules depend on your passport and the purpose of your visit. Check with the Korean embassy before you book.',
    moneyTitle: 'Money tips',
    moneyTips: [
      `Seoul subway: ${won(SUBWAY_KRW.card)} per ride with a T-money or other transit card, ${won(SUBWAY_KRW.single)} with a single ticket.`,
      'Instant tax refund at participating shops: receipts of ₩15,000 or more and under ₩1,000,000, up to ₩5,000,000 per trip. Show your passport when you pay.',
    ],
    estimateNote: 'Flights switch to today’s cheapest fare when it is found. Everything marked “Estimate” is calculated from the sources on this page.',
    perNight: ' a night', direct: 'Direct', stops: n => `${n} stop${n > 1 ? 's' : ''}`, via: 'No direct route was found, so these fly to Seoul (ICN).', live: 'Today', est: 'Estimate',
  },
  ja: {
    from: '出発国', city: '目的地', nights: '日程', travelers: '人数', style: '旅行スタイル',
    styles: { budget: '節約', standard: '標準', luxury: '贅沢' }, date: '出発日', shopping: '買い物（1人1日）',
    length: n => `${n}泊${n + 1}日`, people: n => `${n}人`,
    total: '予想総額', perPerson: '1人あたり', flight: '往復航空券', hotel: (r, n) => `ホテル（${r}室 × ${n}泊）`, food: '食費',
    transport: '現地交通・空港往復', activities: '観光・体験', shoppingL: '買い物', extras: 'eSIM', extrasKeta: 'eSIM・K-ETA',
    liveTitle: '今日の最安値', liveFor: (a, b) => `${a}〜${b}の価格`, liveShort: '最安値を調べられるのは14泊までのため、航空券は14泊の日程で表示しています。', liveFlights: '往復航空券（1人あたり）', liveHotels: '評価4.0以上のホテル',
    loading: '航空券とホテルを確認しています。10秒ほどかかることがあります。', noFlights: 'この日程の運賃が見つからないため、総額には推定値を使っています。', noHotels: 'この日程のホテルが見つからないため、総額には推定値を使っています。',
    lostAll: '今日の価格を読み込めなかったため、総額は推定値です。', lostFlights: '今日の運賃を読み込めなかったため、総額には推定値を使っています。', lostHotels: 'ホテルの価格を読み込めませんでした。',
    again: s => `約${s}秒後にもう一度確認します。`, retry: 'もう一度確認', retrying: '確認中',
    checked: time => `${time}に確認`, older: time => `いまは価格を更新できません。${time}に確認した価格です。`, recent: '最近の価格', early: 'この日程の価格はまだ公開されていないため、総額には推定値を使っています。',
    compareFlights: 'Skyscannerで比較', moreHotels: 'Agodaでもっと見る', activitiesLink: c => `Klookで${c}のツアー・チケットを見る`,
    hotelNote: 'ホテル名は韓国語の読みをアルファベットで表しています。韓国語の名前をコピーすると、地図アプリでの検索やタクシーで見せるときに使えます。', copyName: '韓国語名をコピー', copied: 'コピーしました', copyFailed: 'コピーできません',
    entryTitle: '入国の条件', entryExempt: '2027年12月31日までK-ETAの申請は不要です。出発前にk-eta.go.krで確認してください。',
    entryKeta: '出発前にK-ETAの申請が必要です。手数料₩10,000は上の総額に含まれています。申請は公式サイトk-eta.go.krだけで行ってください。',
    entryVisa: 'ビザの条件は旅券と目的によって異なります。予約前に韓国大使館で確認してください。',
    moneyTitle: 'お金のヒント',
    moneyTips: [
      `ソウルの地下鉄：T-moneyなどの交通カードなら1回${won(SUBWAY_KRW.card)}、1回券は${won(SUBWAY_KRW.single)}です。`,
      '即時免税：対象店舗で1回の会計が₩15,000以上₩1,000,000未満、旅行全体で₩5,000,000まで。会計のときにパスポートを見せてください。',
    ],
    estimateNote: '航空券は、最安値が見つかると今日の価格に切り替わります。「推定」の項目は、このページの出典をもとに計算しています。',
    perNight: '／泊', direct: '直行便', stops: n => `乗り継ぎ${n}回`, via: '直行便が見つからないため、ソウル（ICN）着の便を表示しています。', live: '今日の価格', est: '推定',
  },
  zh: {
    from: '出發地', city: '目的地', nights: '天數', travelers: '人數', style: '旅遊風格',
    styles: { budget: '省錢', standard: '舒適', luxury: '奢華' }, date: '出發日期', shopping: '購物（每人每天）',
    length: n => `${n + 1}天${n}夜`, people: n => `${n}人`,
    total: '預估總花費', perPerson: '每人', flight: '來回機票', hotel: (r, n) => `住宿（${r}間 × ${n}晚）`, food: '餐費',
    transport: '當地交通與機場來回', activities: '景點與體驗', shoppingL: '購物', extras: 'eSIM', extrasKeta: 'eSIM、K-ETA',
    liveTitle: '今日最低價', liveFor: (a, b) => `${a}至${b}的價格`, liveShort: '最低價最多查詢14晚，因此機票以14晚的行程顯示。', liveFlights: '來回機票（每人）', liveHotels: '評分4.0以上的住宿',
    loading: '正在查詢機票與住宿，可能需要10秒左右。', noFlights: '這個日期查不到票價，總花費暫用估算值。', noHotels: '這個日期查不到住宿，總花費暫用估算值。',
    lostAll: '無法載入今天的價格，總花費為估算值。', lostFlights: '無法載入今天的票價，總花費暫用估算值。', lostHotels: '無法載入住宿價格。',
    again: s => `約${s}秒後會再查一次。`, retry: '重新查詢', retrying: '查詢中',
    checked: time => `${time}查詢`, older: time => `目前無法更新價格，以下是${time}查詢的結果。`, recent: '近期價格', early: '這個日期的價格尚未公布，總花費暫用估算值。',
    compareFlights: '到 Skyscanner 比價', moreHotels: '到 Agoda 看更多', activitiesLink: c => `在 Klook 看${c}行程與票券`,
    hotelNote: '住宿名稱以英文字母標示韓文讀音。複製韓文名稱後，可在地圖 App 搜尋，或直接給計程車司機看。', copyName: '複製韓文名稱', copied: '已複製', copyFailed: '無法複製',
    entryTitle: '入境規定', entryExempt: '2027年12月31日前不需申請K-ETA。出發前請到k-eta.go.kr確認。',
    entryKeta: '出發前需申請K-ETA，費用₩10,000已計入上方總額。請只在官方網站k-eta.go.kr申請。',
    entryVisa: '簽證規定依護照與入境目的而不同，訂票前請先向韓國駐外館處確認。',
    moneyTitle: '省錢小提醒',
    moneyTips: [
      `首爾地鐵：用T-money等交通卡每趟${won(SUBWAY_KRW.card)}，單程票${won(SUBWAY_KRW.single)}。`,
      '即時退稅：在特約商店單筆₩15,000以上、未滿₩1,000,000，整趟最多₩5,000,000。結帳時請出示護照。',
    ],
    estimateNote: '查到最低價時，機票會換成今天的價格。標示「估算」的項目依本頁資料來源計算。',
    perNight: '／晚', direct: '直飛', stops: n => `轉機${n}次`, via: '查不到直達航線，因此顯示飛往首爾（ICN）的航班。', live: '今日價格', est: '估算',
  },
};

const DEFAULT_ORIGIN: Record<KLang, string> = { en: 'US', ja: 'JP', zh: 'TW' };
/** The live lookup takes up to 14 nights and starts two days from now. */
const LIVE_NIGHTS = 14;
const MAX_NIGHTS = 30;
const inDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

const lost = (b: LiveBlock) => b.state === 'busy' || b.state === 'down';
/** Seconds until the missing parts may be there, or null when nothing is missing. */
const retryAfter = ({ blocks }: KoreaLiveResponse) => {
  const missing = [blocks.flights, blocks.stays].filter(lost);
  return missing.length ? Math.max(...missing.map(b => b.retryAfter ?? 30)) : null;
};

// globals.css draws range inputs 4px high, too thin for a thumb: a taller box
// with the same line in the middle.
const RANGE = { className: 'block w-full [&::-webkit-slider-thumb]:!h-6 [&::-webkit-slider-thumb]:!w-6', style: { height: 32, background: 'linear-gradient(#475569, #475569) center / 100% 4px no-repeat' } };

/** Room for a list that is still being looked up, so the page below does not jump. */
function Bones({ height }: { height: string }) {
  return <div aria-hidden className="space-y-2">{[0, 1, 2, 3].map(i => <div key={i} className={`${height} animate-pulse rounded-xl bg-slate-900/60`} />)}</div>;
}

function skyscannerUrl(from: string, to: string, depart: string, ret: string) {
  const f = (d: string) => d.slice(2).replace(/-/g, '');
  return `https://www.skyscanner.net/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/${f(depart)}/${f(ret)}/`;
}

/** `rates`: units per US dollar the page around it uses, so both show the same amounts until the live answer brings newer ones. */
export default function KoreaCalculator({
  lang = 'en', initialOrigin, initialCity = 'seoul', initialNights = 4, rates: pageRates = FALLBACK_RATES,
}: { lang?: KLang; initialOrigin?: string; initialCity?: string; initialNights?: number; rates?: Record<string, number> }) {
  const t = T[lang];
  const [originCode, setOriginCode] = useState(getOrigin(initialOrigin)?.code ?? DEFAULT_ORIGIN[lang]);
  const [citySlug, setCitySlug] = useState(getKCity(initialCity)?.slug ?? 'seoul');
  const [nights, setNights] = useState(initialNights);
  const [travelers, setTravelers] = useState(2);
  const [style, setStyle] = useState<KStyle>('standard');
  // Empty in the prebuilt HTML, which can be weeks old: the date comes from the visitor's clock.
  const [dates, setDates] = useState({ depart: '', min: '', max: '' });
  const [shopping, setShopping] = useState<number | null>(null);
  const [totalBox, setTotalBox] = useState<HTMLElement | null>(null);
  const [listBox, setListBox] = useState<HTMLElement | null>(null);
  const { depart } = dates;

  const origin = getOrigin(originCode) ?? ORIGINS[0];
  const city = getKCity(citySlug) ?? KCITIES[0];
  const liveNights = Math.min(nights, LIVE_NIGHTS);

  useEffect(() => { setDates({ depart: inDays(30), min: inDays(2), max: inDays(330) }); }, []);

  // The whole site gets a few lookups a minute, so nobody asks before the total or the list is on screen.
  const totalInView = useInView(totalBox, '0px');
  const listInView = useInView(listBox);
  const query = new URLSearchParams({ origin: origin.code, city: city.slug, nights: String(liveNights), adults: String(travelers), depart });
  const { data, current, loading, failed, retryIn, refresh } = useLive<KoreaLiveResponse>(
    `/api/korea-live?${query}`, { enabled: depart !== '' && (totalInView || listInView), settle: 700, retryAfter },
  );
  useEffect(() => {
    if (data) track('deals', data.flights.length || data.stays.length ? 'ok' : retryAfter(data) === null ? 'none' : 'error');
  }, [data]);
  useEffect(() => {
    if (failed) trackFailure('deals', 'error');
  }, [failed]);

  const rates = data?.rates?.[origin.currency] && data.rates.KRW ? data.rates : pageRates;
  // Prices of the choice before this one would be wrong for it: show the estimate until the new ones arrive.
  const fresh = current ? data : null;
  const waiting = !fresh && !failed;
  const liveFlight = style !== 'luxury' ? fresh?.flights[0]?.perPerson : undefined;
  const goodStay = fresh?.stays.find(s => (s.rating ?? 0) >= 4) ?? fresh?.stays[0];
  // The hotel search is for up to four people in one room.
  const liveRooms = Math.ceil(travelers / Math.min(travelers, 4));
  const liveHotel = style === 'budget' && goodStay ? goodStay.nightlyWithTax : undefined;
  const est = useMemo(() => estimateKorea({
    origin, city, nights, travelers, style,
    flightPerPerson: liveFlight,
    hotelPerRoomNight: liveHotel,
    rooms: liveHotel ? liveRooms : undefined,
    shoppingPerDay: shopping ?? undefined,
  }), [origin, city, nights, travelers, style, liveFlight, liveHotel, liveRooms, shopping]);

  const m = (krw: number) => fmtMoney(krw, origin.currency, rates);
  const perDay = Math.round(est.shopping / est.days / travelers);
  const tag = (b: LiveBlock) => (b.stale ? t.recent : t.live);
  const rows: { k: keyof typeof est; label: string; live?: string | false }[] = [
    { k: 'flight', label: t.flight, live: !!fresh && !!liveFlight && tag(fresh.blocks.flights) },
    { k: 'hotel', label: t.hotel(est.rooms, nights), live: !!fresh && !!liveHotel && tag(fresh.blocks.stays) },
    { k: 'food', label: t.food },
    { k: 'transport', label: t.transport },
    { k: 'activities', label: t.activities },
    { k: 'shopping', label: t.shoppingL },
    { k: 'extras', label: origin.entry === 'keta' ? t.extrasKeta : t.extras },
  ];
  const entryText = origin.entry === 'keta-exempt' ? t.entryExempt : origin.entry === 'keta' ? t.entryKeta : t.entryVisa;
  const flightDest = fresh?.flightAirport ?? city.airport;
  // What is missing, what is older than it should be, and what is simply not there.
  const noFares = failed || (!!fresh && lost(fresh.blocks.flights));
  const noStays = failed || (!!fresh && lost(fresh.blocks.stays));
  const problem = noFares && noStays ? t.lostAll : noFares ? t.lostFlights : noStays ? t.lostHotels
    : fresh && (fresh.blocks.flights.stale || fresh.blocks.stays.stale) ? t.older(fmtTime(fresh.fetchedAt, lang)) : null;
  const reason = (b: LiveBlock | undefined, none: string) => (b?.state === 'none' ? none : b?.state === 'early' ? t.early : null);
  // The searches elsewhere are for the whole trip, not only for the nights that can be looked up here.
  const start = fresh?.depart ?? depart;
  const end = start && addDays(start, nights);
  const agoda = `https://www.agoda.com/search?textToSearch=${encodeURIComponent(city.name.en)}&checkIn=${start}&checkOut=${end}&adults=${travelers}&rooms=${Math.ceil(travelers / 2)}`;

  const field = 'mt-1 w-full bg-slate-700/60 border border-slate-600 rounded-xl px-3 py-2.5 text-sm';
  const box = 'bg-slate-800 rounded-2xl border border-slate-700/60';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-4 lg:gap-5 lg:grid-rows-[auto_1fr]">
      <div className={`${box} p-4 sm:p-5 grid grid-cols-2 gap-4`}>
        <label className="block min-w-0">
          <span className="text-xs text-slate-300">{t.from}</span>
          <select data-u="korea_set" data-v="origin:{value}" value={originCode} onChange={e => setOriginCode(e.target.value)} className={field}>
            {ORIGINS.map(o => <option key={o.code} value={o.code}>{o.name[lang]}</option>)}
          </select>
        </label>
        <label className="block min-w-0">
          <span className="text-xs text-slate-300">{t.city}</span>
          <select data-u="korea_set" data-v="city:{value}" value={citySlug} onChange={e => setCitySlug(e.target.value)} className={field}>
            {KCITIES.map(c => <option key={c.slug} value={c.slug}>{c.name[lang]}</option>)}
          </select>
        </label>
        <label className="block min-w-0">
          <span className="text-xs text-slate-300">{t.date}</span>
          <input type="date" data-u="korea_set" data-v="depart:{when}" value={depart} min={dates.min} max={dates.max} onChange={e => { const v = e.target.value; if (v) setDates(d => ({ ...d, depart: v })); }} className={field} />
        </label>
        <label className="block min-w-0">
          <span className="text-xs text-slate-300">{t.travelers}</span>
          <select data-u="korea_set" data-v="adults:{value}" value={travelers} onChange={e => setTravelers(Number(e.target.value))} className={field}>
            {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{t.people(n)}</option>)}
          </select>
        </label>
        <label className="block col-span-2">
          <span className="flex justify-between text-xs text-slate-300"><span>{t.nights}</span><span className="font-semibold text-white">{t.length(nights)}</span></span>
          <input type="range" min={1} max={MAX_NIGHTS} data-u="korea_set" data-v="nights:{value}" value={nights} aria-valuetext={t.length(nights)} onChange={e => setNights(Number(e.target.value))} {...RANGE} />
        </label>
        <div className="col-span-2" role="group" aria-label={t.style}>
          <span className="text-xs text-slate-300">{t.style}</span>
          <div className="mt-1 grid grid-cols-3 gap-2">
            {(['budget', 'standard', 'luxury'] as KStyle[]).map(s => (
              <button key={s} type="button" data-u="korea_set" data-v={`style:${s}`} aria-pressed={style === s} onClick={() => setStyle(s)} className={`py-2.5 px-1 rounded-xl text-[13px] sm:text-sm border ${style === s ? 'bg-indigo-600/30 border-indigo-500 text-white' : 'bg-slate-700/40 border-slate-600 text-slate-300'}`}>{t.styles[s]}</button>
            ))}
          </div>
        </div>
        <label className="block col-span-2">
          <span className="flex justify-between text-xs text-slate-300"><span>{t.shopping}</span><span className="font-semibold text-white">{m(perDay)}</span></span>
          <input type="range" min={0} max={300000} step={10000} data-u="korea_set" data-v="shopping" value={perDay} aria-valuetext={m(perDay)} onChange={e => setShopping(Number(e.target.value))} {...RANGE} />
        </label>
      </div>

      {/* The total sits right under the choices on a phone, beside them on a wide screen. */}
      <aside ref={setTotalBox} className="lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-20 self-start space-y-4 min-w-0">
        <div className={`${box} p-5 space-y-3`}>
          <p className="text-xs text-slate-300">{city.name[lang]} · {t.length(nights)} · {t.people(travelers)} · {t.styles[style]}</p>
          <div aria-live="polite">
            <p className="text-xs text-slate-300">{t.total}</p>
            <p className="text-3xl font-black tabular-nums">{m(est.total)}</p>
            <p className="text-sm text-slate-300">{t.perPerson} <strong className="text-white">{m(est.perPerson)}</strong> <span className="text-xs">({won(est.perPerson)})</span></p>
          </div>
          <ul className="space-y-2 text-[13px] pt-3 border-t border-slate-700">
            {rows.map(r => (
              <li key={r.k} className="flex justify-between items-baseline gap-2">
                <span className="text-slate-300">{r.label} <span className={`text-[11px] px-1 rounded whitespace-nowrap ${r.live ? 'bg-emerald-800/60 text-emerald-200' : 'bg-slate-700 text-slate-300'}`}>{r.live || t.est}</span></span>
                <span className="tabular-nums">{m(est[r.k] as number)}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-400 leading-relaxed">{t.estimateNote}</p>
        </div>
        <div className={`${box} p-4 space-y-2`}>
          <p className="text-sm font-semibold">🛂 {t.entryTitle}</p>
          <p className="text-[13px] text-slate-300 leading-relaxed">{entryText}</p>
          <p className="text-sm font-semibold pt-2">💳 {t.moneyTitle}</p>
          <ul className="text-[13px] text-slate-300 space-y-1 list-disc pl-4 leading-relaxed">{t.moneyTips.map(x => <li key={x}>{x}</li>)}</ul>
        </div>
      </aside>

      <section ref={setListBox} className={`${box} !border-indigo-700/40 p-4 sm:p-5 space-y-4 min-w-0 self-start`} aria-busy={waiting || loading}>
        <div>
          <h2 className="text-base font-bold">⚡ {t.liveTitle}</h2>
          {fresh && <p className="text-xs text-slate-300 mt-1">{t.liveFor(fmtDate(fresh.depart, lang), fmtDate(fresh.ret, lang))}{!problem && ` · ${t.checked(fmtTime(fresh.fetchedAt, lang))}`}{nights > LIVE_NIGHTS && <span className="block mt-1 text-amber-200">{t.liveShort}</span>}</p>}
        </div>
        {waiting && <p role="status" data-nosnippet="" className="text-sm text-indigo-200">{t.loading}</p>}
        {problem && (
          <div role="status" data-nosnippet="" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2.5">
            <p className="text-[13px] leading-relaxed text-amber-200">{problem}{retryIn !== null && ` ${t.again(retryIn)}`}</p>
            <button type="button" data-u="live_retry" onClick={refresh} disabled={loading} className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-indigo-400 disabled:opacity-60">{loading ? t.retrying : t.retry}</button>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-4">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold mb-2">✈️ {t.liveFlights}</h3>
            {waiting && <Bones height="h-20" />}
            {reason(fresh?.blocks.flights, t.noFlights) && <p className="text-xs text-slate-300">{reason(fresh?.blocks.flights, t.noFlights)}</p>}
            <ul className="space-y-2">
              {fresh?.flights.slice(0, 4).map((f, i) => (
                <li key={i} className="p-3 rounded-xl bg-slate-900/60 border border-slate-700 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold">{airlineName(f.airlineCode, lang)}</p>
                    <p className="text-xs text-slate-300">{origin.airport} → {flightDest} · {f.isDirect ? t.direct : t.stops(f.stops)}</p>
                    <p className="text-xs text-slate-400 tabular-nums">{f.out.depart}–{f.out.arrive}{f.back ? ` / ${f.back.depart}–${f.back.arrive}` : ''}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold tabular-nums">{m(f.perPerson)}</p>
                    <p className="text-xs text-slate-400 tabular-nums">{won(f.perPerson)}</p>
                  </div>
                </li>
              ))}
            </ul>
            {!!fresh?.flights.length && flightDest !== city.airport && <p className="text-xs text-slate-400 mt-1">{t.via}</p>}
            <p className="mt-1 min-h-8">{start && <a className="inline-block py-2 text-xs text-indigo-300 hover:text-indigo-200" target="_blank" rel="sponsored noopener" href={goLink(skyscannerUrl(origin.airport, flightDest, start, end), 'korea-flight')}>{t.compareFlights} →</a>}</p>
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold mb-2">🏨 {t.liveHotels}</h3>
            {waiting && <Bones height="h-28" />}
            {reason(fresh?.blocks.stays, t.noHotels) && <p className="text-xs text-slate-300">{reason(fresh?.blocks.stays, t.noHotels)}</p>}
            <ul className="space-y-2">
              {fresh?.stays.slice(0, 4).map(s => (
                <li key={s.gid} className="p-3 rounded-xl bg-slate-900/60 border border-slate-700">
                  <div className="flex items-start gap-3">
                    {s.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.image} alt="" width={48} height={48} className="w-12 h-12 shrink-0 rounded-lg object-cover" loading="lazy" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold break-words">{readableName(s.name)}</p>
                      <p className="text-xs text-slate-300">{s.rating !== null && <span className="text-amber-300">★ {s.rating} </span>}{stayFacts(s.description, lang, city.name.ko)}</p>
                    </div>
                    <p className="shrink-0 text-right text-sm font-bold tabular-nums">{m(s.nightlyWithTax)}<span className="block text-xs font-normal text-slate-400">{t.perNight.trim()}</span></p>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span lang="ko" className="min-w-0 truncate text-xs text-slate-300">{s.name}</span>
                    <CopyButton text={s.name} labels={{ copy: t.copyName, done: t.copied, failed: t.copyFailed }} />
                  </div>
                </li>
              ))}
            </ul>
            {!!fresh?.stays.length && <p className="text-xs text-slate-400 mt-2 leading-relaxed">{t.hotelNote}</p>}
            <p className="mt-1 min-h-8">{start && <a className="inline-block py-2 text-xs text-indigo-300 hover:text-indigo-200" target="_blank" rel="sponsored noopener" href={goLink(agoda, 'korea-hotel')}>{t.moreHotels} →</a>}</p>
          </div>
        </div>
        <a className="inline-block py-2 text-xs text-orange-300 hover:text-orange-200" target="_blank" rel="sponsored noopener" href={goLink(`https://www.klook.com/${{ en: 'en-US', ja: 'ja', zh: 'zh-TW' }[lang]}/search/result/?query=${encodeURIComponent(lang === 'en' ? city.name.en : city.name[lang])}`, 'korea-klook')}>🎟️ {t.activitiesLink(city.name[lang])} →</a>
      </section>
    </div>
  );
}
