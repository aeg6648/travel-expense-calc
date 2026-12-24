// What a visitor from Korea spends per night besides the flight and the room.
// Writes src/data/ground.json. Every number below is copied from the survey
// named next to it; change a figure only together with its source.
//
//   Surveyed areas use their own survey. The others take the survey of the area
//   in `from`, moved by the difference in price levels (World Bank, ICP 2021,
//   brought up to date with inflation and exchange rates). Visitors do not
//   spend like locals, so only the square root of that difference is applied.
//
// Usage: node build-ground.mjs <src/data dir>
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const { rates, updated } = JSON.parse(readFileSync(path.join(here, 'raw', 'rates.json'), 'utf8'));
const icp = JSON.parse(readFileSync(path.join(here, 'raw', 'icp2021.json'), 'utf8'));
const ISO = { JP: 'JPN', TH: 'THA', VN: 'VNM', TW: 'TWN', SG: 'SGP', PH: 'PHL', ID: 'IDN', MY: 'MYS', FR: 'FRA', ES: 'ESP', TR: 'TUR', US: 'USA', AU: 'AUS', NZ: 'NZL', HK: 'HKG', IT: 'ITA', GR: 'GRC', DE: 'DEU', GB: 'GBR', CH: 'CHE', NL: 'NLD', HR: 'HRV', CZ: 'CZE', CN: 'CHN', IN: 'IND', AE: 'ARE', EG: 'EGY', MA: 'MAR', CA: 'CAN', MX: 'MEX', MN: 'MNG', NP: 'NPL' };

// Currency, exchange rates and inflation since 2020 come from the site itself.
const travel = readFileSync(path.join(root, 'src', 'lib', 'travel-data.ts'), 'utf8');
const H = {};
for (const m of travel.matchAll(/code: '([A-Z]{2})'[\s\S]*?currency: '([A-Z]{3})'[\s\S]*?historicalRates: \[([\s\S]*?)\]/g)) {
  H[m[1]] = { cur: m[2], y: Object.fromEntries([...m[3].matchAll(/year: (\d+), krwPerUsd: ([\d.]+), krwPerLocal: ([\d.]+), localInflationPct: (-?[\d.]+)/g)].map(x => [x[1], { usd: +x[2], local: +x[3], infl: +x[4] }])) };
}
/** Local currency units per dollar in a year. */
const perUsd = (c, year) => H[c].y[year].usd / H[c].y[year].local;
const krw = cur => rates.KRW / rates[cur];
/** Price level today in won, same scale for all countries. Parts: food, transport, activities, shopping. */
const SERIES = ['1111000', '1107300', '9110000', '9020000'];
const level = (c, part) => { const h = H[c]; let infl = 1; for (const [y, v] of Object.entries(h.y)) if (+y > 2021) infl *= 1 + v.infl / 100; return icp[ISO[c]][SERIES[part]] * infl * krw(h.cur) / h.y[2021].local; };

const PARTS = ['food', 'localTransport', 'activities', 'shopping'];
const SURVEY = {
  // 参考10, 参考7: 飲食費 27,733.6 / 交通費 8,481.2 / 娯楽等 5,052.4 / 買物代 25,555.7 yen per trip, 3.4373 nights
  JP: { src: 'jp', cur: 'JPY', night: [27733.5742, 8481.2436, 5052.4216, 25555.7366].map(x => x / 3.4373) },
  // 表 7-4-1, US dollars per night: 旅館外餐飲 45.87, 交通 19.16, 娛樂 11.47, 購物 36.10
  TW: { src: 'tw', cur: 'TWD', night: [45.87, 19.16, 11.47, 36.10].map(x => x * perUsd('TW', 2025)) },
  // p. 105, vacation visitors: HK$4,151, dining 28 %, shopping 20 %, others 20 %; p. 33: 2.2 nights. "Others" halved.
  HK: { src: 'hk', cur: 'HKD', night: [0.28, 0.10, 0.10, 0.20].map(x => x * 4151 / 2.2), filled: ['localTransport', 'activities'] },
  // Per capita by place of residence: food 274.76, shopping 200.29 S$ per trip, 2.91 days
  SG: { src: 'sg', cur: 'SGD', night: [274.7628 / 2.9107, null, null, 200.2857 / 2.9107], from: 'TH' },
  // Receipts from Koreans, million baht: food 12,542.60, transport 4,909.37, entertainment 7,168.00 + sightseeing 3,259.82, shopping 8,858.70; 1,555,227 arrivals x 6.56 days
  TH: { src: 'th', cur: 'THB', night: [12542.60, 4909.37, 7168.00 + 3259.82, 8858.70].map(x => x * 1e6 / (1555227 * 6.56)) },
  // Appendix 15, US dollars per trip: food 278.53, local transport 65.24 + car rental 55.53, entertainment 119.94 + local tours 46.30, shopping 156.18; 7.79 nights
  ID: { src: 'id', cur: 'IDR', night: [278.53, 65.24 + 55.53, 119.94 + 46.30, 156.18].map(x => x / 7.79 * perUsd('ID', 2025)) },
  // RM 6,029.34 per trip: food 13.5 %, local transport 6.3 %, entertainment 6.0 % + organised tours 12.6 %, shopping 20.4 %; 6.8 nights
  MY: { src: 'my', cur: 'MYR', night: [0.135, 0.063, 0.186, 0.204].map(x => x * 6029.34 / 6.8) },
  // Table 84, dollars per day: food 75.8, transport 26.3 less flights between islands 5.2, entertainment 33.6, shopping 52.9
  'US-HI': { src: 'hi', cur: 'USD', night: [75.8, 21.1, 33.6, 52.9] },
  // pp. 44-46, dollars per party that spent on the item: food 412, transport 420, activities 826, shopping 479; 4 people, 4 nights
  'US-GU': { src: 'gu', cur: 'USD', night: [412, 420, 826, 479].map(x => x / 16) },
  // Tableau 2, euros per day: nourriture 29, transport 9, loisirs 13, achats 40
  FR: { src: 'fr', cur: 'EUR', night: [29, 9, 13, 40] },
};
/** Areas without a survey of their own, and whose survey stands in. */
const FROM = {
  CN: 'JP', VN: 'TH', PH: 'TH', IN: 'TH', NP: 'TH', MN: 'TH', 'US-MP': 'US-GU',
  ES: 'FR', IT: 'FR', DE: 'FR', GB: 'FR', CH: 'FR', CZ: 'FR', GR: 'FR', NL: 'FR', HR: 'FR', TR: 'FR',
  AE: 'FR', EG: 'FR', MA: 'FR', US: 'FR', CA: 'FR', MX: 'FR', AU: 'FR', NZ: 'FR',
};
const POWER = Number(process.env.POWER ?? 0.5);

const areas = {};
const wonNight = (code, part) => SURVEY[code].night[part] * krw(SURVEY[code].cur);
const moved = (code, from, part) => { const c = code.slice(0, 2), f = from.slice(0, 2); return wonNight(from, part) * (c === f ? 1 : (level(c, part) / level(f, part)) ** POWER); };
const digits = n => Number(n.toPrecision(3));
for (const [code, s] of Object.entries(SURVEY)) {
  const night = s.night.map((v, i) => digits(v ?? moved(code, s.from, i) / krw(s.cur)));
  const filled = s.filled ?? s.night.flatMap((v, i) => (v === null ? [PARTS[i]] : []));
  areas[code] = { cur: s.cur, night, src: s.src, ...(filled.length ? { filled } : {}) };
}
for (const [code, from] of Object.entries(FROM)) {
  const cur = H[code.slice(0, 2)].cur;
  areas[code] = { cur, night: [0, 1, 2, 3].map(i => digits(moved(code, from, i) / krw(cur))), src: SURVEY[from].src, from };
}

const sources = {
  jp: { org: '일본 관광청', title: '인바운드 소비 동향 조사 2025년 확정치', url: 'https://www.mlit.go.jp/kankocho/content/002025515.xls', year: '2025년' },
  tw: { org: '대만 교통부 관광서', title: '2025년 방문 여행자 소비 및 동향 조사', url: 'https://admin.taiwan.net.tw/fapi/AttFile?id=42113&type=AttFile', year: '2025년' },
  hk: { org: '홍콩관광청', title: 'Visitor Profile Report 2025', url: 'https://partnernet.hktb.com/filemanager/researchpub/4109/604152/Visitor%20Profile%202025FY%20-%20Full%20Version.pdf', year: '2025년', note: '교통비와 입장료는 조사에서 기타로 묶여 있어 반씩 나눴어요.' },
  sg: { org: '싱가포르관광청', title: 'Quarterly Tourism Receipts', url: 'https://d25bk8ik9h33y5.cloudfront.net/public-uploads/quarterly-tr/QUARTERLY_TR_20260701.xlsx', year: '2025년', note: '교통비와 입장료는 발표하지 않아서 태국 조사에 물가 차이를 반영했어요.' },
  th: { org: '태국 관광체육부', title: 'Tourism Receipts from International Tourist Arrivals 2025', url: 'https://www.mots.go.th/images/v2022_44103322-8065-4b6c-8bd1-f950fd8304f4.xlsx', year: '2025년' },
  id: { org: '인도네시아 통계청', title: 'International Visitors Expenditure Statistics 2025', url: 'https://www.bps.go.id/id/publication/2026/05/05/5d0ec91c10b00f0302bc6757/international-visitors-expenditure-statistics-2025.html', year: '2025년' },
  my: { org: '말레이시아관광청', title: "Malaysia's Tourist Profile 2024 by Selected Markets", url: 'https://data.tourism.gov.my/frontend/pdf/Malaysia_Tourist_Profile_2024%20v2.pdf', year: '2024년' },
  hi: { org: '하와이주 경제개발관광부', title: '2025 Annual Visitor Research Report', url: 'https://files.hawaii.gov/dbedt/economic/tourism/annual-reports/2025-annual-visitor.xlsx', year: '2025년' },
  gu: { org: '괌정부관광청', title: 'FY26 Korea Market Visitor Exit Survey', url: 'https://guamvisitorsbureau.com/sites/default/files/fy26_annual_korea_market_report_gvb_ves_0.pdf', year: '2025년 10월~2026년 9월', note: '일행이 함께 쓴 돈을 평균 인원인 4명으로 나눴어요.' },
  fr: { org: '파리 지역 관광청', title: 'Enjeux Île-de-France n°266', url: 'https://pro.visitparisregion.com/content/download/59888/file/Enjeux%20Ile-de-France%20n%C2%B0266%20-%20VF%203.pdf', year: '2024년' },
};
const out = { rates: Object.fromEntries(Object.entries(rates).map(([k, v]) => [k, Number(v.toPrecision(7))])), ratesAt: new Date(updated).toISOString().slice(0, 10), areas, sources };
if (process.argv[2]) writeFileSync(path.join(process.argv[2], 'ground.json'), JSON.stringify(out));
for (const [code, a] of Object.entries(areas)) { const w = a.night.map(v => Math.round(v * krw(a.cur) / 1000)); console.log(`${code.padEnd(6)} ${a.from ? '<' + a.from.padEnd(6) : '       '} 식비 ${String(w[0]).padStart(4)} 교통 ${String(w[1]).padStart(4)} 활동 ${String(w[2]).padStart(4)} 쇼핑 ${String(w[3]).padStart(4)} = ${w.reduce((x, y) => x + y)}천원/박 ${a.filled ? 'filled ' + a.filled.join(',') : ''}`); }
