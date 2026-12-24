// Inbound: "How much does a trip to Korea cost?" for foreign visitors.
//
// Every number here is either sourced (see KOREA_SOURCES) or labelled as an
// estimate in the UI. Flights/hotels/tours are replaced by live MyRealTrip
// prices when available.

/** Day the figures or texts of the Korea pages last changed. For the sitemap. */
export const KOREA_UPDATED_AT = '2026-12-24';

export type KStyle = 'budget' | 'standard' | 'luxury';
export type KLang = 'en' | 'ja' | 'zh';

export interface Origin {
  code: string;      // ISO country
  slug: string;      // url slug
  name: { en: string; ja: string; zh: string };
  from?: string;     // English name after "from", when it needs an article or people use a short form
  currency: string;
  airport: string;   // main departure airport (IATA)
  flightKRW: number; // fallback economy round trip, KRW (estimate)
  entry: 'keta-exempt' | 'keta' | 'visa-check';
}

export const ORIGINS: Origin[] = [
  { code: 'US', slug: 'usa', name: { en: 'United States', ja: 'アメリカ', zh: '美國' }, from: 'the US', currency: 'USD', airport: 'LAX', flightKRW: 1_600_000, entry: 'keta-exempt' },
  { code: 'JP', slug: 'japan', name: { en: 'Japan', ja: '日本', zh: '日本' }, currency: 'JPY', airport: 'NRT', flightKRW: 340_000, entry: 'keta-exempt' },
  { code: 'TW', slug: 'taiwan', name: { en: 'Taiwan', ja: '台湾', zh: '台灣' }, currency: 'TWD', airport: 'TPE', flightKRW: 420_000, entry: 'keta-exempt' },
  { code: 'HK', slug: 'hong-kong', name: { en: 'Hong Kong', ja: '香港', zh: '香港' }, currency: 'HKD', airport: 'HKG', flightKRW: 480_000, entry: 'keta-exempt' },
  { code: 'CN', slug: 'china', name: { en: 'China', ja: '中国', zh: '中國' }, currency: 'CNY', airport: 'PVG', flightKRW: 380_000, entry: 'visa-check' },
  { code: 'SG', slug: 'singapore', name: { en: 'Singapore', ja: 'シンガポール', zh: '新加坡' }, currency: 'SGD', airport: 'SIN', flightKRW: 700_000, entry: 'keta-exempt' },
  { code: 'TH', slug: 'thailand', name: { en: 'Thailand', ja: 'タイ', zh: '泰國' }, currency: 'THB', airport: 'BKK', flightKRW: 520_000, entry: 'keta' },
  { code: 'VN', slug: 'vietnam', name: { en: 'Vietnam', ja: 'ベトナム', zh: '越南' }, currency: 'VND', airport: 'SGN', flightKRW: 480_000, entry: 'visa-check' },
  { code: 'PH', slug: 'philippines', name: { en: 'Philippines', ja: 'フィリピン', zh: '菲律賓' }, from: 'the Philippines', currency: 'PHP', airport: 'MNL', flightKRW: 450_000, entry: 'visa-check' },
  { code: 'MY', slug: 'malaysia', name: { en: 'Malaysia', ja: 'マレーシア', zh: '馬來西亞' }, currency: 'MYR', airport: 'KUL', flightKRW: 600_000, entry: 'keta' },
  { code: 'ID', slug: 'indonesia', name: { en: 'Indonesia', ja: 'インドネシア', zh: '印尼' }, currency: 'IDR', airport: 'CGK', flightKRW: 700_000, entry: 'visa-check' },
  { code: 'AU', slug: 'australia', name: { en: 'Australia', ja: 'オーストラリア', zh: '澳洲' }, currency: 'AUD', airport: 'SYD', flightKRW: 1_200_000, entry: 'keta-exempt' },
  { code: 'GB', slug: 'uk', name: { en: 'United Kingdom', ja: 'イギリス', zh: '英國' }, from: 'the UK', currency: 'GBP', airport: 'LHR', flightKRW: 1_400_000, entry: 'keta-exempt' },
  { code: 'DE', slug: 'germany', name: { en: 'Germany', ja: 'ドイツ', zh: '德國' }, currency: 'EUR', airport: 'FRA', flightKRW: 1_300_000, entry: 'keta-exempt' },
  { code: 'FR', slug: 'france', name: { en: 'France', ja: 'フランス', zh: '法國' }, currency: 'EUR', airport: 'CDG', flightKRW: 1_300_000, entry: 'keta-exempt' },
  { code: 'CA', slug: 'canada', name: { en: 'Canada', ja: 'カナダ', zh: '加拿大' }, currency: 'CAD', airport: 'YVR', flightKRW: 1_500_000, entry: 'keta-exempt' },
];

export interface KCity {
  slug: string;
  name: { en: string; ja: string; zh: string; ko: string };
  airport: string;          // inbound airport; falls back to ICN if no route
  keyword: string;          // MyRealTrip domestic keyword
  lat: number; lon: number;
  hotel: Record<KStyle, number>;      // per room-night, KRW, tax incl.
  food: Record<KStyle, number>;       // per person per day
  transport: Record<KStyle, number>;  // per person per day
  activities: Record<KStyle, number>; // per person per day
  airportTransfer: Record<KStyle, number>; // per person, round trip
}

// Food: built from the Korea Consumer Agency "참가격" Seoul averages (Sep 2026):
// kimbap ₩3,923 · kimchi-jjigae set ₩8,846 · jajangmyeon ₩7,808 · bibimbap ₩12,000 ·
// naengmyeon ₩12,692 · samgyeopsal 200 g ₩21,321.
//   budget   ≈ kimbap + kimchi-jjigae set + jajangmyeon + coffee/snacks ≈ ₩25,000
//   standard ≈ bibimbap + naengmyeon + BBQ dinner with sides + café      ≈ ₩55,000
//   luxury   ≈ restaurant lunch + Korean beef / fine dining dinner       ≈ ₩120,000
// Busan uses the same survey's Busan column (≈ 0.89× Seoul).
// Hotels: MyRealTrip listing snapshot for 9–11 Dec 2026 (2 adults):
//   budget = 10th percentile, standard = 3–4★ median, luxury = 5★ median.
// Transport: Seoul subway base fare ₩1,550 with a transit card (since 28 Jun 2025).
export const KCITIES: KCity[] = [
  {
    slug: 'seoul', name: { en: 'Seoul', ja: 'ソウル', zh: '首爾', ko: '서울' }, airport: 'ICN', keyword: '서울', lat: 37.57, lon: 126.98,
    hotel: { budget: 121_000, standard: 175_000, luxury: 372_000 },
    food: { budget: 25_000, standard: 55_000, luxury: 120_000 },
    transport: { budget: 7_000, standard: 15_000, luxury: 45_000 },
    activities: { budget: 5_000, standard: 25_000, luxury: 70_000 },
    airportTransfer: { budget: 20_000, standard: 34_000, luxury: 140_000 },
  },
  {
    slug: 'busan', name: { en: 'Busan', ja: '釜山', zh: '釜山', ko: '부산' }, airport: 'PUS', keyword: '부산', lat: 35.18, lon: 129.08,
    hotel: { budget: 55_000, standard: 90_000, luxury: 269_000 },
    food: { budget: 22_000, standard: 49_000, luxury: 107_000 },
    transport: { budget: 7_000, standard: 15_000, luxury: 40_000 },
    activities: { budget: 5_000, standard: 22_000, luxury: 60_000 },
    airportTransfer: { budget: 6_000, standard: 20_000, luxury: 60_000 },
  },
  {
    slug: 'jeju', name: { en: 'Jeju', ja: '済州', zh: '濟州', ko: '제주' }, airport: 'CJU', keyword: '제주', lat: 33.5, lon: 126.53,
    hotel: { budget: 39_000, standard: 76_000, luxury: 228_000 },
    food: { budget: 25_000, standard: 55_000, luxury: 120_000 },
    transport: { budget: 12_000, standard: 35_000, luxury: 80_000 },
    activities: { budget: 5_000, standard: 25_000, luxury: 70_000 },
    airportTransfer: { budget: 4_000, standard: 15_000, luxury: 40_000 },
  },
];

/** Average prices in Seoul, September 2026 (참가격), and the subway fare. Same sources as the food figures above. */
export const SEOUL_PRICES: { name: Record<KLang, string>; krw: number }[] = [
  { name: { en: 'Kimbap, one roll', ja: 'キンパ 1本', zh: '紫菜飯捲 1條' }, krw: 3_923 },
  { name: { en: 'Jajangmyeon (black bean noodles)', ja: 'チャジャンミョン（韓国式ジャージャー麺）', zh: '韓式炸醬麵' }, krw: 7_808 },
  { name: { en: 'Kimchi stew with rice', ja: 'キムチチゲ定食', zh: '泡菜鍋套餐' }, krw: 8_846 },
  { name: { en: 'Bibimbap', ja: 'ビビンバ', zh: '拌飯' }, krw: 12_000 },
  { name: { en: 'Naengmyeon (cold noodles)', ja: '冷麺', zh: '冷麵' }, krw: 12_692 },
  { name: { en: 'Grilled pork belly, 200 g', ja: 'サムギョプサル 200g', zh: '烤五花肉 200克' }, krw: 21_321 },
];
export const SUBWAY_KRW = { card: 1_550, single: 1_650 };

export const SHOPPING_PER_DAY: Record<KStyle, number> = { budget: 10_000, standard: 40_000, luxury: 120_000 };
export const ESIM_KRW = 25_000; // whole trip, estimate

export function getOrigin(x?: string | null): Origin | undefined {
  if (!x) return undefined;
  const k = x.toLowerCase();
  return ORIGINS.find(o => o.slug === k || o.code.toLowerCase() === k);
}
export function getKCity(x?: string | null): KCity | undefined {
  if (!x) return undefined;
  const k = x.toLowerCase();
  return KCITIES.find(c => c.slug === k || c.name.en.toLowerCase() === k || c.name.ko === x);
}

/** A date as each language writes it: 24 Dec 2026, 2026年12月24日. */
export function fmtDate(iso: string, lang: KLang): string {
  const [y, m, d] = iso.split('-').map(Number);
  return lang === 'en' ? `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}` : `${y}年${m}月${d}日`;
}

/** When something was looked up, on the visitor's own clock: 24 Dec 2026, 05:10. */
export function fmtTime(at: string, lang: KLang): string {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${fmtDate(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, lang)}${lang === 'en' ? ',' : ''} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

export interface KEstimate {
  flight: number; hotel: number; food: number; transport: number; activities: number;
  shopping: number; extras: number; total: number; perPerson: number; rooms: number; days: number;
}

export function estimateKorea(opts: {
  origin: Origin; city: KCity; nights: number; travelers: number; style: KStyle;
  flightPerPerson?: number; hotelPerRoomNight?: number; shoppingPerDay?: number;
  /** Rooms the hotel price is for. Two people share one when not given. */
  rooms?: number;
}): KEstimate {
  const { origin, city, nights, travelers, style } = opts;
  const days = nights + 1;
  const rooms = opts.rooms ?? Math.ceil(travelers / 2);
  const flightPP = opts.flightPerPerson ?? origin.flightKRW;
  const flight = Math.round(flightPP * (style === 'luxury' ? 1.6 : 1)) * travelers;
  const hotel = (opts.hotelPerRoomNight ?? city.hotel[style]) * rooms * nights;
  const food = city.food[style] * days * travelers;
  const transport = (city.transport[style] * days + city.airportTransfer[style]) * travelers;
  const activities = city.activities[style] * days * travelers;
  const shopping = (opts.shoppingPerDay ?? SHOPPING_PER_DAY[style]) * days * travelers;
  const extras = ESIM_KRW * travelers + (origin.entry === 'keta' ? 10_000 * travelers : 0);
  const total = flight + hotel + food + transport + activities + shopping + extras;
  return { flight, hotel, food, transport, activities, shopping, extras, total, perPerson: Math.round(total / travelers), rooms, days };
}

export const KOREA_DAYS = [4, 5, 7];

/** Countries of departure each language has cost pages for. English has all of them. */
export const COST_ORIGINS: Record<KLang, string[]> = { en: ORIGINS.map(o => o.slug), ja: ['japan'], zh: ['taiwan', 'hong-kong'] };
/** Languages the cost page for one country exists in. */
export const costLanguages = (originSlug: string): KLang[] => (['en', 'ja', 'zh'] as KLang[]).filter(l => COST_ORIGINS[l].includes(originSlug));
/** The language as hreflang and lang attributes want it. */
export const langTag = (lang: KLang) => (lang === 'zh' ? 'zh-Hant' : lang);
export function koreaSlug(city: string, days: number, origin: string) {
  return `${city}-${days}-days-from-${origin}`;
}
export function parseKoreaSlug(slug: string): { city: KCity; days: number; origin: Origin } | null {
  const m = slug.match(/^([a-z]+)-(\d+)-days-from-([a-z-]+)$/);
  if (!m) return null;
  const city = getKCity(m[1]);
  const origin = ORIGINS.find(o => o.slug === m[3]);
  const days = Number(m[2]);
  if (!city || !origin || !KOREA_DAYS.includes(days)) return null;
  return { city, days, origin };
}
export function allKoreaSlugs(lang: KLang = 'en'): string[] {
  const out: string[] = [];
  for (const c of KCITIES) for (const d of KOREA_DAYS) for (const o of COST_ORIGINS[lang]) out.push(koreaSlug(c.slug, d, o));
  return out;
}

export const KOREA_SOURCES: { label: Record<KLang, string>; url: string }[] = [
  {
    label: { en: 'Korea Consumer Agency: eating-out prices (Seoul, Sep 2026)', ja: '韓国消費者院：外食価格（ソウル、2026年9月）', zh: '韓國消費者院：外食價格（首爾，2026年9月）' },
    url: 'https://www.price.go.kr/tprice/portal/servicepriceinfo/dineoutprice/dineOutPriceList.do',
  },
  {
    label: { en: 'Seoul Metropolitan Government: subway fares (from 28 Jun 2025)', ja: 'ソウル市：地下鉄運賃（2025年6月28日から）', zh: '首爾市政府：地鐵票價（2025年6月28日起）' },
    url: 'https://english.seoul.go.kr/policy/transportation/modes-of-transport/subway/',
  },
  {
    label: { en: 'K-ETA: temporary exemption extended to 31 Dec 2027 (notice 23 Nov 2026)', ja: 'K-ETA：一時免除を2027年12月31日まで延長（2026年11月23日告知）', zh: 'K-ETA：暫時免除延長至2027年12月31日（2026年11月23日公告）' },
    url: 'https://www.k-eta.go.kr/portal/board/viewboarddetail.do?bbsSn=332884&locale=EN',
  },
  {
    label: { en: 'VisitKorea: immediate tax refund limits', ja: 'VisitKorea：即時免税の上限', zh: 'VisitKorea：即時退稅限額' },
    url: 'https://english.visitkorea.or.kr/svc/contents/contentsView.do?menuSn=489&vcontsId=248765',
  },
  {
    label: { en: 'MyRealTrip: live flight and hotel prices', ja: 'MyRealTrip：航空券とホテルのリアルタイム価格', zh: 'MyRealTrip：機票與住宿即時價格' },
    url: 'https://www.myrealtrip.com',
  },
  {
    label: { en: 'Rates By Exchange Rate API', ja: 'Rates By Exchange Rate API（為替レート）', zh: 'Rates By Exchange Rate API（匯率）' },
    url: 'https://www.exchangerate-api.com',
  },
];

export const CURRENCY_SYMBOL: Record<string, string> = {
  USD: '$', JPY: '¥', TWD: 'NT$', HKD: 'HK$', CNY: 'CN¥', SGD: 'S$', THB: '฿', VND: '₫', PHP: '₱',
  MYR: 'RM', IDR: 'Rp', AUD: 'A$', GBP: '£', EUR: '€', CAD: 'C$', KRW: '₩',
};

/**
 * Units per US dollar on 7 December 2026 (open.er-api.com, the same snapshot
 * api/exchange-rates falls back to). For the moments today's rates are missing:
 * a currency without a rate used to be shown as dollars with its own sign.
 */
export const FALLBACK_RATES_DATE = '2026-12-07';
export const FALLBACK_RATES: Record<string, number> = {
  USD: 1, KRW: 1318, JPY: 160.7, TWD: 33.03, HKD: 7.83, CNY: 6.67, SGD: 1.296, THB: 34, VND: 26063,
  PHP: 64.1, MYR: 4.19, IDR: 18407, AUD: 1.519, GBP: 0.77, EUR: 0.924, CAD: 1.423,
};

/** The currencies the Korea pages use, out of the 160 in the answer. */
export const pickRates = (rates: Record<string, number>) => Object.fromEntries(Object.keys(FALLBACK_RATES).map(c => [c, rates[c]]));

export const won = (krw: number) => `₩${Math.round(krw).toLocaleString('en-US')}`;

const inCurrency = (krw: number, currency: string, rates: Record<string, number>) =>
  (krw / (rates.KRW ?? FALLBACK_RATES.KRW)) * (rates[currency] ?? FALLBACK_RATES[currency]);

/** An amount for tables. Large sums in yen, dong and rupiah lose digits that mean nothing. */
export function fmtMoney(krw: number, currency: string, rates: Record<string, number>): string {
  if (currency === 'KRW' || !(currency in FALLBACK_RATES)) return won(krw);
  const v = inCurrency(krw, currency, rates);
  const step = !['JPY', 'VND', 'IDR'].includes(currency) || (currency === 'JPY' && v < 1_000) ? 1 : v >= 10_000 ? 100 : 10;
  return `${CURRENCY_SYMBOL[currency]}${(Math.round(v / step) * step).toLocaleString('en-US')}`;
}

/** Digits after the point in everyday prices. The other currencies are paid in whole units. */
const CENTS: Record<string, 1 | 2> = { USD: 2, EUR: 2, GBP: 2, CAD: 2, AUD: 2, SGD: 2, MYR: 2, HKD: 1, CNY: 1 };

/** A small price, such as a meal: $2.98, not $3, but NT$97, not NT$97.09. */
export function fmtPrice(krw: number, currency: string, rates: Record<string, number>): string {
  const v = inCurrency(krw, currency, rates);
  const cents = CENTS[currency];
  if (!cents || v >= 100) return fmtMoney(krw, currency, rates);
  return `${CURRENCY_SYMBOL[currency]}${cents === 2 ? v.toFixed(2) : Number(v.toFixed(1))}`;
}

/** The same amount for a sentence or a title: three digits that mean something, ₱59,042 → ₱59,000. */
export function fmtAbout(krw: number, currency: string, rates: Record<string, number>, lang: KLang = 'en'): string {
  const v = inCurrency(krw, currency, rates);
  const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 2);
  const n = Math.round(v / step) * step;
  if (lang === 'ja' && currency === 'JPY') return n >= 10_000 ? `${Number((n / 10_000).toFixed(1))}万円` : `${n.toLocaleString('en-US')}円`;
  return `${CURRENCY_SYMBOL[currency]}${n.toLocaleString('en-US')}`;
}
