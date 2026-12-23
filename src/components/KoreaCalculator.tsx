'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ORIGINS, KCITIES, KOREA_SOURCES, estimateKorea, fmtMoney, getOrigin, getKCity,
  type KStyle, type KLang,
} from '@/lib/korea';
import type { KoreaLiveResponse } from '@/lib/live/types';
import { goLink } from '@/lib/affiliate';
import { track, trackFailure } from '@/lib/usage/client';

interface Dict {
  from: string; city: string; nights: string; travelers: string; style: string;
  styles: Record<KStyle, string>; date: string; shopping: string;
  total: string; perPerson: string; flight: string; hotel: string; food: string;
  transport: string; activities: string; shoppingL: string; extras: string;
  liveTitle: string; liveFlights: string; liveHotels: string; loading: string; noFlights: string;
  compareFlights: string; moreHotels: string; activitiesLink: string;
  entryTitle: string; entryExempt: string; entryKeta: string; entryVisa: string;
  moneyTitle: string; moneyTips: string[]; sources: string; estimateNote: string;
  perNight: string; direct: string; stops: (n: number) => string; via: (a: string) => string; live: string; est: string;
}

const T: Record<KLang, Dict> = {
  en: {
    from: 'Flying from', city: 'Destination', nights: 'Nights', travelers: 'Travelers', style: 'Travel style',
    styles: { budget: 'Budget', standard: 'Comfort', luxury: 'Luxury' }, date: 'Departure date', shopping: 'Shopping per person per day',
    total: 'Estimated total', perPerson: 'per person', flight: 'Round-trip flights', hotel: 'Hotel', food: 'Food',
    transport: 'Local transport (incl. airport)', activities: 'Sights & activities', shoppingL: 'Shopping', extras: 'eSIM / K-ETA',
    liveTitle: 'Live prices today', liveFlights: 'Cheapest round-trip flights', liveHotels: 'Cheapest hotels rated 4.0+',
    loading: 'Checking live flights and hotels… (up to 10 s)', noFlights: 'No live fares found for these dates — using an estimate.',
    compareFlights: 'Compare on Skyscanner', moreHotels: 'More hotels on Agoda', activitiesLink: 'Seoul tours & passes on Klook',
    entryTitle: 'Entry requirement', entryExempt: 'K-ETA is temporarily NOT required for your passport until 31 Dec 2027 (check k-eta.go.kr before you fly).',
    entryKeta: 'You need a K-ETA before departure (₩10,000 fee, included above). Apply only at k-eta.go.kr.',
    entryVisa: 'Visa rules depend on your passport and purpose — check the Korean embassy or k-eta.go.kr before booking.',
    moneyTitle: 'Money tips',
    moneyTips: [
      'Seoul subway: ₩1,550 per ride with a T-money / transit card (₩1,650 single ticket).',
      'Instant tax refund at participating shops: ₩15,000+ per receipt, under ₩1,000,000 per receipt, up to ₩5,000,000 per trip. Show your passport.',
      'Average Seoul meal prices (Sep 2026): kimbap ₩3,923 · kimchi stew set ₩8,846 · bibimbap ₩12,000 · BBQ pork 200 g ₩21,321.',
    ],
    sources: 'Sources', estimateNote: 'Flights and hotels switch to live MyRealTrip prices when available; other items are estimates built from the sources below.',
    perNight: '/night', direct: 'Direct', stops: (n: number) => `${n} stop${n > 1 ? 's' : ''}`, via: (a: string) => `via ${a}`, live: 'Live', est: 'Estimate',
  },
  ja: {
    from: '出発国', city: '目的地', nights: '泊数', travelers: '人数', style: '旅行スタイル',
    styles: { budget: '節約', standard: 'スタンダード', luxury: 'ラグジュアリー' }, date: '出発日', shopping: '買い物（1人1日）',
    total: '予想総額', perPerson: '1人あたり', flight: '往復航空券', hotel: 'ホテル', food: '食費',
    transport: '現地交通（空港往復含む）', activities: '観光・アクティビティ', shoppingL: '買い物', extras: 'eSIM / K-ETA',
    liveTitle: '今日のリアルタイム最安値', liveFlights: '往復航空券の最安値', liveHotels: '評価4.0以上のホテル最安値',
    loading: '航空券とホテルを確認中…（最大10秒）', noFlights: 'この日程のリアルタイム運賃が見つからないため推定値を使っています。',
    compareFlights: 'Skyscannerで比較', moreHotels: 'Agodaでホテルをもっと見る', activitiesLink: 'Klookでソウルのツアー・パス',
    entryTitle: '入国要件', entryExempt: '2027年12月31日までK-ETAは一時免除です（出発前にk-eta.go.krで確認してください）。',
    entryKeta: '出発前にK-ETAが必要です（手数料₩10,000、上記に含む）。申請は公式サイトk-eta.go.krのみ。',
    entryVisa: 'ビザ要件は旅券・目的により異なります。予約前に韓国大使館またはk-eta.go.krで確認してください。',
    moneyTitle: 'お金のヒント',
    moneyTips: [
      'ソウル地下鉄：交通カード利用で1回₩1,550（1回券₩1,650）。',
      '即時免税：1回の会計₩15,000以上₩1,000,000未満、旅行全体で₩5,000,000まで。パスポート提示が必要。',
      'ソウルの平均外食価格（2026年9月）：キンパ₩3,923・キムチチゲ定食₩8,846・ビビンバ₩12,000・サムギョプサル200g ₩21,321。',
    ],
    sources: '出典', estimateNote: '航空券とホテルは取得でき次第MyRealTripのリアルタイム価格に切り替わります。その他は下記出典に基づく推定です。',
    perNight: '/泊', direct: '直行便', stops: (n: number) => `乗継${n}回`, via: (a: string) => `${a}経由`, live: 'リアルタイム', est: '推定',
  },
  zh: {
    from: '出發地', city: '目的地', nights: '晚數', travelers: '人數', style: '旅遊風格',
    styles: { budget: '省錢', standard: '舒適', luxury: '奢華' }, date: '出發日期', shopping: '購物（每人每天）',
    total: '預估總花費', perPerson: '每人', flight: '來回機票', hotel: '住宿', food: '餐費',
    transport: '當地交通（含機場來回）', activities: '景點・體驗', shoppingL: '購物', extras: 'eSIM / K-ETA',
    liveTitle: '今日即時最低價', liveFlights: '來回機票最低價', liveHotels: '評分4.0以上飯店最低價',
    loading: '正在查詢即時機票與飯店…（最多10秒）', noFlights: '此日期查無即時票價，暫用估算值。',
    compareFlights: '到 Skyscanner 比價', moreHotels: '在 Agoda 看更多飯店', activitiesLink: 'Klook 首爾行程・票券',
    entryTitle: '入境規定', entryExempt: '你的護照在2027年12月31日前暫時免申請K-ETA（出發前請到k-eta.go.kr確認）。',
    entryKeta: '出發前需申請K-ETA（費用₩10,000，已計入）。請只在官方網站k-eta.go.kr申請。',
    entryVisa: '簽證規定依護照與目的而異，訂票前請向韓國駐外館處或k-eta.go.kr確認。',
    moneyTitle: '省錢小提醒',
    moneyTips: [
      '首爾地鐵：用交通卡每趟₩1,550（單程票₩1,650）。',
      '即時退稅：單筆₩15,000以上、未滿₩1,000,000，整趟最多₩5,000,000，需出示護照。',
      '首爾平均外食價格（2026年9月）：紫菜飯捲₩3,923・泡菜鍋套餐₩8,846・拌飯₩12,000・五花肉200g ₩21,321。',
    ],
    sources: '資料來源', estimateNote: '機票與飯店會在取得後換成 MyRealTrip 即時價格，其餘為依下列資料來源的估算。',
    perNight: '/晚', direct: '直飛', stops: (n: number) => `轉機${n}次`, via: (a: string) => `經${a}`, live: '即時', est: '估算',
  },
};

const DEFAULT_ORIGIN: Record<KLang, string> = { en: 'US', ja: 'JP', zh: 'TW' };

function skyscannerUrl(from: string, to: string, depart: string, ret: string) {
  const f = (d: string) => d.slice(2).replace(/-/g, '');
  return `https://www.skyscanner.net/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/${f(depart)}/${f(ret)}/`;
}

export default function KoreaCalculator({
  lang = 'en', initialOrigin, initialCity = 'seoul', initialNights = 4,
}: { lang?: KLang; initialOrigin?: string; initialCity?: string; initialNights?: number }) {
  const t = T[lang];
  const [originCode, setOriginCode] = useState(getOrigin(initialOrigin)?.code ?? DEFAULT_ORIGIN[lang]);
  const [citySlug, setCitySlug] = useState(getKCity(initialCity)?.slug ?? 'seoul');
  const [nights, setNights] = useState(initialNights);
  const [travelers, setTravelers] = useState(2);
  const [style, setStyle] = useState<KStyle>('standard');
  const [depart, setDepart] = useState(() => {
    const d = new Date(Date.now() + 30 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [shopping, setShopping] = useState<number | null>(null);
  const [rates, setRates] = useState<Record<string, number>>({ KRW: 1336, USD: 1 });
  const [live, setLive] = useState<KoreaLiveResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const origin = getOrigin(originCode) ?? ORIGINS[0];
  const city = getKCity(citySlug) ?? KCITIES[0];

  useEffect(() => {
    fetch('/api/exchange-rates').then(r => r.json()).then(d => d.rates && setRates(d.rates)).catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true; // false once another choice replaced this one
    const id = setTimeout(() => {
      setLoading(true);
      const q = new URLSearchParams({ origin: origin.code, city: city.slug, nights: String(nights), adults: String(travelers), depart });
      fetch(`/api/korea-live?${q}`)
        .then(r => r.json())
        .then((d: KoreaLiveResponse) => {
          if (!alive) return;
          track('deals', !d.ok ? 'error' : d.flights.length || d.stays.length ? 'ok' : 'none');
          setLive(d.ok ? d : null);
        })
        .catch(() => {
          if (!alive) return;
          trackFailure('deals', 'error');
          setLive(null);
        })
        .finally(() => alive && setLoading(false));
    }, 700);
    return () => { alive = false; clearTimeout(id); };
  }, [origin.code, city.slug, nights, travelers, depart]);

  const liveFlightPP = live?.flights[0]?.perPerson;
  const goodStay = live?.stays.find(s => (s.rating ?? 0) >= 4) ?? live?.stays[0];
  const liveHotel = style === 'budget' && goodStay ? goodStay.nightlyWithTax : undefined;
  const est = useMemo(() => estimateKorea({
    origin, city, nights, travelers, style,
    flightPerPerson: style !== 'luxury' ? liveFlightPP : undefined,
    hotelPerRoomNight: liveHotel,
    shoppingPerDay: shopping ?? undefined,
  }), [origin, city, nights, travelers, style, liveFlightPP, liveHotel, shopping]);

  const krwPerUsd = rates.KRW ?? 1336;
  const m = (krw: number) => fmtMoney(krw, origin.currency, krwPerUsd, rates);
  const won = (krw: number) => `₩${Math.round(krw).toLocaleString('en-US')}`;
  const rows: { k: keyof typeof est; label: string; live?: boolean }[] = [
    { k: 'flight', label: t.flight, live: !!liveFlightPP && style !== 'luxury' },
    { k: 'hotel', label: `${t.hotel} (${est.rooms} × ${nights})`, live: !!liveHotel },
    { k: 'food', label: t.food },
    { k: 'transport', label: t.transport },
    { k: 'activities', label: t.activities },
    { k: 'shopping', label: t.shoppingL },
    { k: 'extras', label: t.extras },
  ];
  const entryText = origin.entry === 'keta-exempt' ? t.entryExempt : origin.entry === 'keta' ? t.entryKeta : t.entryVisa;
  const flightDest = live?.flightAirport ?? city.airport;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-5">
      <div className="space-y-4">
        <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700/60 grid grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs text-slate-300">{t.from}</span>
            <select data-u="korea_set" data-v="origin:{value}" value={originCode} onChange={e => setOriginCode(e.target.value)} className="mt-1 w-full bg-slate-700/60 border border-slate-600 rounded-xl px-3 py-2 text-sm">
              {ORIGINS.map(o => <option key={o.code} value={o.code}>{o.name[lang]} ({o.currency})</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-slate-300">{t.city}</span>
            <select data-u="korea_set" data-v="city:{value}" value={citySlug} onChange={e => setCitySlug(e.target.value)} className="mt-1 w-full bg-slate-700/60 border border-slate-600 rounded-xl px-3 py-2 text-sm">
              {KCITIES.map(c => <option key={c.slug} value={c.slug}>{c.name[lang]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-slate-300">{t.date}</span>
            <input type="date" data-u="korea_set" data-v="depart:{when}" value={depart} onChange={e => e.target.value && setDepart(e.target.value)} className="mt-1 w-full bg-slate-700/60 border border-slate-600 rounded-xl px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs text-slate-300">{t.travelers}</span>
            <select data-u="korea_set" data-v="adults:{value}" value={travelers} onChange={e => setTravelers(Number(e.target.value))} className="mt-1 w-full bg-slate-700/60 border border-slate-600 rounded-xl px-3 py-2 text-sm">
              {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label className="block col-span-2">
            <div className="flex justify-between text-xs text-slate-300"><span>{t.nights}</span><span className="font-semibold text-white">{nights}</span></div>
            <input type="range" min={2} max={14} data-u="korea_set" data-v="nights:{value}" value={nights} onChange={e => setNights(Number(e.target.value))} className="w-full accent-indigo-500" />
          </label>
          <div className="col-span-2">
            <span className="text-xs text-slate-300">{t.style}</span>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {(['budget', 'standard', 'luxury'] as KStyle[]).map(s => (
                <button key={s} type="button" data-u="korea_set" data-v={`style:${s}`} onClick={() => setStyle(s)} className={`py-2 rounded-xl text-sm border ${style === s ? 'bg-indigo-600/30 border-indigo-500 text-white' : 'bg-slate-700/40 border-slate-600 text-slate-300'}`}>{t.styles[s]}</button>
              ))}
            </div>
          </div>
          <label className="block col-span-2">
            <div className="flex justify-between text-xs text-slate-300"><span>{t.shopping}</span><span className="font-semibold text-white">{m(shopping ?? (est.shopping / est.days / travelers))}</span></div>
            <input type="range" min={0} max={300000} step={10000} data-u="korea_set" data-v="shopping" value={shopping ?? Math.round(est.shopping / est.days / travelers)} onChange={e => setShopping(Number(e.target.value))} className="w-full accent-pink-500" />
          </label>
        </div>

        {/* Live */}
        <section className="bg-slate-800 rounded-2xl p-5 border border-indigo-700/40 space-y-4">
          <h2 className="text-base font-bold">⚡ {t.liveTitle}</h2>
          {loading && !live && <p className="text-sm text-indigo-200 animate-pulse">{t.loading}</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-sm font-semibold">✈️ {t.liveFlights}</h3>
                {live && <a className="text-[11px] text-indigo-300" target="_blank" rel="sponsored noopener" href={goLink(skyscannerUrl(origin.airport, flightDest, live.depart, live.ret), 'korea-flight')}>{t.compareFlights} →</a>}
              </div>
              {live && live.flights.length === 0 && <p className="text-xs text-slate-400">{t.noFlights}</p>}
              <ul className="space-y-2">
                {live?.flights.slice(0, 4).map((f, i) => (
                  <li key={i} className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-700 flex items-center gap-3">
                    <span className="w-9 h-9 rounded-lg bg-slate-700 text-[11px] font-bold flex items-center justify-center">{f.airlineCode}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate">{origin.airport} → {flightDest} · {f.isDirect ? t.direct : t.stops(f.stops)}</p>
                      <p className="text-[11px] text-slate-400">{f.out.depart}→{f.out.arrive}{f.back ? ` · ${f.back.depart}→${f.back.arrive}` : ''}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold">{m(f.perPerson)}</p>
                      <p className="text-[10px] text-slate-500">{won(f.perPerson)}</p>
                    </div>
                  </li>
                ))}
              </ul>
              {live && flightDest !== city.airport && <p className="text-[10px] text-slate-500 mt-1">{t.via(flightDest)}</p>}
            </div>
            <div>
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-sm font-semibold">🏨 {t.liveHotels}</h3>
                <a className="text-[11px] text-indigo-300" target="_blank" rel="sponsored noopener" href={goLink(`https://www.agoda.com/search?textToSearch=${encodeURIComponent(city.name.en)}&checkIn=${live?.depart ?? ''}&checkOut=${live?.ret ?? ''}&adults=${travelers}&rooms=${est.rooms}`, 'korea-hotel')}>{t.moreHotels} →</a>
              </div>
              <ul className="space-y-2">
                {live?.stays.slice(0, 4).map(s => (
                  <li key={s.gid} className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-700 flex items-center gap-3">
                    {s.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.image} alt="" className="w-12 h-12 rounded-lg object-cover" loading="lazy" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate">{s.name}</p>
                      <p className="text-[11px] text-amber-300">{s.rating !== null ? `★ ${s.rating}` : ''} <span className="text-slate-500">{s.description.split(' · ')[0]}</span></p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold">{m(s.nightlyWithTax)}<span className="text-[10px] text-slate-400">{t.perNight}</span></p>
                      <p className="text-[10px] text-slate-500">{won(s.nightlyWithTax)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <a className="inline-block text-xs text-orange-300" target="_blank" rel="sponsored noopener" href={goLink(`https://www.klook.com/en-US/search/result/?query=${encodeURIComponent(city.name.en)}`, 'korea-klook')}>🎟️ {t.activitiesLink} →</a>
        </section>
      </div>

      <aside className="lg:sticky lg:top-20 self-start space-y-4">
        <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700/60 space-y-3">
          <p className="text-xs text-slate-400">{city.name[lang]} · {nights}N{nights + 1}D · {travelers} · {t.styles[style]}</p>
          <p className="text-[11px] text-slate-400">{t.total}</p>
          <p className="text-3xl font-black">{m(est.total)}</p>
          <p className="text-xs text-slate-400">{won(est.total)} · {t.perPerson} {m(est.perPerson)}</p>
          <ul className="space-y-1.5 text-xs pt-2 border-t border-slate-700">
            {rows.map(r => (
              <li key={r.k} className="flex justify-between gap-2">
                <span className="text-slate-300">{r.label} <span className={`text-[9px] px-1 rounded ${r.live ? 'bg-emerald-800/60 text-emerald-200' : 'bg-slate-700 text-slate-400'}`}>{r.live ? t.live : t.est}</span></span>
                <span className="tabular-nums">{m(est[r.k] as number)}</span>
              </li>
            ))}
          </ul>
          <p className="text-[10px] text-slate-500 leading-relaxed">{t.estimateNote}</p>
        </div>
        <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700/60 space-y-2">
          <p className="text-xs font-semibold">🛂 {t.entryTitle}</p>
          <p className="text-xs text-slate-300 leading-relaxed">{entryText}</p>
          <p className="text-xs font-semibold pt-2">💳 {t.moneyTitle}</p>
          <ul className="text-xs text-slate-300 space-y-1 list-disc pl-4">{t.moneyTips.map(x => <li key={x}>{x}</li>)}</ul>
        </div>
        <div className="text-[10px] text-slate-500 space-y-1">
          <p className="font-semibold text-slate-400">{t.sources}</p>
          {KOREA_SOURCES.map(s => <a key={s.url} href={s.url} target="_blank" rel="noopener" className="block hover:text-slate-300">· {s.label}</a>)}
        </div>
      </aside>
    </div>
  );
}
