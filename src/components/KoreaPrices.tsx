import { SEOUL_PRICES, SUBWAY_KRW, fmtPrice, won, type KLang } from '@/lib/korea';

const T: Record<KLang, { title: string; note: string; subway: string }> = {
  en: { title: 'What things cost in Korea', note: 'Average restaurant prices in Seoul, September 2026 (Korea Consumer Agency). Subway: Seoul fare for one ride.', subway: 'Subway ride (transit card)' },
  ja: { title: '韓国の物価の目安', note: '外食はソウルの平均価格です（2026年9月、韓国消費者院）。地下鉄はソウルの1回分の運賃です。', subway: '地下鉄 1回（交通カード）' },
  zh: { title: '韓國物價參考', note: '外食為首爾平均價格（2026年9月，韓國消費者院）。地鐵為首爾單趟票價。', subway: '地鐵 1趟（交通卡）' },
};

/** Meals and a subway ride in the visitor's own money, with the won price they will see on the menu. */
export default function KoreaPrices({ lang, currency, rates }: { lang: KLang; currency: string; rates: Record<string, number> }) {
  const t = T[lang];
  const items = [...SEOUL_PRICES.map(p => ({ name: p.name[lang], krw: p.krw })), { name: t.subway, krw: SUBWAY_KRW.card }];
  return (
    <section id="prices" className="scroll-mt-20">
      <h2 className="text-xl font-bold mb-3">{t.title}</h2>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 rounded-2xl border border-slate-700 bg-slate-800/40 px-4 py-2 text-sm">
        {items.map(i => (
          <div key={i.name} className="flex items-baseline justify-between gap-3 py-2 border-b border-slate-700/50 last:border-0">
            <dt className="text-slate-300">{i.name}</dt>
            <dd className="shrink-0 text-right tabular-nums"><strong>{fmtPrice(i.krw, currency, rates)}</strong> <span className="text-xs text-slate-400">{won(i.krw)}</span></dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-slate-400 mt-2 leading-relaxed">{t.note}</p>
    </section>
  );
}
