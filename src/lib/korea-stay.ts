// What a foreign visitor can read about a MyRealTrip hotel. The listing is
// Korean ("4성급 · 호텔 · 명동 · 서울 · 대한민국").

import type { KLang } from '@/lib/korea';
import { romanize } from '@/lib/romanize';

const TYPES: Record<string, Record<KLang, string>> = {
  호텔: { en: 'Hotel', ja: 'ホテル', zh: '飯店' },
  레지던스: { en: 'Serviced residence', ja: 'レジデンス', zh: '酒店式公寓' },
  리조트: { en: 'Resort', ja: 'リゾート', zh: '度假村' },
  게스트하우스: { en: 'Guesthouse', ja: 'ゲストハウス', zh: '民宿' },
  호스텔: { en: 'Hostel', ja: 'ホステル', zh: '青年旅館' },
  모텔: { en: 'Motel', ja: 'モーテル', zh: '汽車旅館' },
  펜션: { en: 'Pension', ja: 'ペンション', zh: '渡假小屋' },
  콘도: { en: 'Condo', ja: 'コンドミニアム', zh: '公寓式酒店' },
  한옥: { en: 'Hanok (traditional house)', ja: '韓屋（伝統家屋）', zh: '韓屋' },
  풀빌라: { en: 'Pool villa', ja: 'プールヴィラ', zh: '泳池別墅' },
  현지민박: { en: 'Private stay', ja: '民泊', zh: '民宿' },
  한인민박: { en: 'Private stay', ja: '民泊', zh: '民宿' },
};
const STARS: Record<KLang, (n: string) => string> = { en: n => `${n}-star`, ja: n => `${n}つ星`, zh: n => `${n}星級` };
/** Parts that say nothing to someone who already chose the city. */
const SKIP = ['기타', '대한민국', '한국'];

/** "4-star · Hotel · Myeongdong". Korean words without a known meaning are left out, except the area, which is spelled by sound. */
export function stayFacts(description: string, lang: KLang, cityKo: string): string {
  const parts = description.split('·').map(p => p.trim()).filter(p => p && p !== cityKo && !SKIP.includes(p));
  const stars = parts.map(p => /^([\d.]+)성급$/.exec(p)?.[1]).find(Boolean);
  const type = parts.find(p => TYPES[p]);
  const area = parts.find(p => !TYPES[p] && !/성급$/.test(p));
  return [stars && STARS[lang](stars), type && TYPES[type][lang], area && romanize(area)].filter(Boolean).join(' · ');
}
