// Collects what the data files are made of: fares and hotel rates from the
// public tool server of MyRealTrip (mcp-servers.myrealtrip.com). One question
// every 13 seconds, because the server takes five a minute; the whole list needs
// about five hours. Stop and start at will: answers on disk are not asked again.
//
//   node collect.mjs <raw dir>          then build-fares.mjs, build-stays.mjs
//   node collect.mjs <raw dir> --list   only says what is left to ask
//
// Files in the raw folder:
//   dir-KIX, all-KIX      lowest fare of 180 departure days, direct / any flight
//   h2dir-KIX, h2all-KIX  the 180 days after those
//   fsc-KIX               the same, Korean Air and Asiana direct only
//   srch-KIX, biz-KIX     every flight of one ordinary day, economy / business
//   stay-osaka            100 hotels on that day; star3- to star5- where a class has few
//   m01-osaka to m12-     the same question in every other month
//   x03-osaka …           a second week of a month in which the first was far from usual
//   y06-frankfurt …       a third week where the first two are far apart: one of them is a fair
//   wk-, wk2-, wk3-       weekends; the third only where the first two disagree
//   solo-                 one guest instead of two
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BLOSSOM, FEAST_IN_MARCH, FIRST_DAY, MONTH_DAYS, SEARCH_DAY, SECOND_HALF, SECOND_WEEK, THIRD_WEEK, THIRD_WEEKEND, WEEKENDS } from './dates.mjs';

const raw = process.argv[2];
if (!raw) { console.log('usage: node collect.mjs <raw dir>'); process.exit(1); }
mkdirSync(raw, { recursive: true });
const GAP_MS = 12_700;
const SERVER = 'https://mcp-servers.myrealtrip.com/mcp';

/** Days away from home for which each route is priced (nights + 1). */
const DAYS = {
  NRT: 4, HND: 4, KIX: 4, FUK: 4, CTS: 4, OKA: 4, TPE: 4, KHH: 4, HKG: 4, PVG: 4, PEK: 4, TAO: 4, DYG: 5, UBN: 5,
  BKK: 5, HKT: 6, CNX: 5, DAD: 5, HAN: 5, SGN: 5, CXR: 5, PQC: 5, SIN: 5, CEB: 5, KLO: 5, MPH: 5, MNL: 5, DPS: 6, KUL: 5, BKI: 5, GUM: 5, SPN: 5,
  DEL: 8, KTM: 8, HNL: 7, JFK: 8, LAX: 8, LAS: 8, SFO: 8, YVR: 8, YYZ: 8, CUN: 9, SYD: 8, MEL: 8, BNE: 8, AKL: 9, ZQN: 9,
  CDG: 9, NCE: 9, LHR: 9, FCO: 9, VCE: 9, MXP: 9, BCN: 9, MAD: 9, IST: 9, BER: 9, MUC: 9, FRA: 9, ZRH: 9, PRG: 9, ATH: 9, JTR: 9, AMS: 9, DBV: 9, ZAG: 9, DXB: 7, CAI: 9, RAK: 9,
};
const FAR = 7;
const STARS = { 3: 'threestar', 4: 'fourstar', 5: 'fivestar' };
/** A class with fewer hotels than this in the first answer is asked for on its own. */
const FEW = 12;

const here = path.dirname(fileURLToPath(import.meta.url));
const list = readFileSync(path.join(here, '..', '..', 'src', 'lib', 'destinations.ts'), 'utf8');
const cities = [...list.matchAll(/slug: '([a-z]+)'.*?countryCode: '([A-Z]{2})'.*?keyword: '([^']+)'(.*)/g)]
  .map(m => ({ slug: m[1], country: m[2], keyword: m[3], popular: m[4].includes('popular: true') }))
  .sort((a, b) => Number(b.popular) - Number(a.popular));

const sleep = ms => new Promise(r => setTimeout(r, ms));
const add = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const file = key => path.join(raw, `${key}.json`);
const load = key => { try { return JSON.parse(readFileSync(file(key), 'utf8')); } catch { return null; } };
const save = (key, data) => writeFileSync(file(key), JSON.stringify(data));
const log = s => { console.log(s); appendFileSync(path.join(raw, 'collect.log'), `${s}\n`); };

let last = 0;
async function ask(name, args) {
  const wait = last + GAP_MS - Date.now(); if (wait > 0) await sleep(wait);
  last = Date.now();
  const r = await fetch(SERVER, {
    method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: last, method: 'tools/call', params: { name, arguments: args } }), signal: AbortSignal.timeout(45_000),
  });
  const text = (await r.text()).trim();
  if (r.status === 429 || text.includes('RATE_LIMITED')) return { limited: true };
  const body = JSON.parse(text.startsWith('{') ? text : text.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5)).join(''));
  return body.result ?? { error: body.error };
}

const routes = Object.entries(DAYS);
const starOf = row => Number(/([\d.]+)성급/.exec(String(row[5]))?.[1] ?? 0);
const flownDirect = a => (load(`dir-${a}`)?.items ?? []).length > 0;
const calendar = (key, a, more) => ({ kind: 'calendar', key, to: a, period: DAYS[a], more });
const search = (key, a, cabin) => ({ kind: 'search', key, to: a, period: DAYS[a], cabin });
const stay = (key, c, more = {}) => ({ kind: 'stay', key, keyword: c.keyword, more: { checkIn: SEARCH_DAY, checkOut: add(SEARCH_DAY, 3), adultCount: 2, ...more } });

const won = s => Number(/(\d+)\s*원/.exec(String(s ?? '').replace(/,/g, ''))?.[1] ?? 0);
const hotels = key => (load(key)?.list ?? []).filter(x => starOf(x) > 0 && (won(x[2]) || won(x[1])));
/** Guest houses, which ask the same price all year, fill the first page (Paris, Berlin): other days are asked for 4-star hotels. */
const guestHouses = c => { const all = load(`stay-${c.slug}`); return hotels(`stay-${c.slug}`).length < 30 && all?.pagination?.totalCount > all?.list.length + 40; };
const other = (key, c, day) => stay(key, c, { checkIn: day, checkOut: add(day, 3), ...(guestHouses(c) ? { starRating: STARS[4] } : {}) });

const middle = list => { const s = [...list].sort((a, b) => a - b); return s[s.length >> 1]; };
/** Rates of the same hotels against SEARCH_DAY; null where too few are in both answers. */
function against(c, key) {
  const march = new Map(['stay', 'star3', 'star4', 'star5'].flatMap(k => hotels(`${k}-${c.slug}`)).map(x => [x[0], won(x[2]) || won(x[1])]));
  const r = hotels(`${key}-${c.slug}`).filter(x => march.has(x[0])).map(x => (won(x[2]) || won(x[1])) / march.get(x[0]));
  return r.length >= 8 ? middle(r) : null;
}
/** Months whose rates lie far from the middle of the year. */
function unusual(c) {
  const level = { '03': 1 };
  for (const m of Object.keys(MONTH_DAYS)) { const r = against(c, `m${m}`); if (r !== null) level[m] = r; }
  const usual = middle(Object.values(level));
  return Object.keys(level).filter(m => level[m] / usual >= 1.35 || level[m] / usual <= 0.72);
}

/** Months whose two weeks disagree by half or more. */
function apart(c) {
  return Object.keys(THIRD_WEEK).filter(m => {
    const w = [m === '03' ? 1 : against(c, `m${m}`), against(c, `x${m}`)];
    return w.every(x => x !== null) && Math.max(...w) / Math.min(...w) >= 1.5;
  });
}

/** In this order: later ones depend on what the earlier ones found. */
const phases = [
  () => routes.flatMap(([a]) => [calendar(`all-${a}`, a, { transfer: 1, departureDate: FIRST_DAY }), calendar(`dir-${a}`, a, { transfer: 0, departureDate: FIRST_DAY })]),
  () => cities.map(c => stay(`stay-${c.slug}`, c)),
  () => routes.map(([a]) => search(`srch-${a}`, a, 'ECONOMY')),
  () => routes.map(([a, days]) => { const any = days >= FAR || !flownDirect(a); return calendar(`h2${any ? 'all' : 'dir'}-${a}`, a, { transfer: any ? 1 : 0, departureDate: SECOND_HALF }); }),
  () => routes.filter(([a]) => flownDirect(a)).map(([a]) => calendar(`fsc-${a}`, a, { transfer: 0, airlines: ['KE', 'OZ'], departureDate: FIRST_DAY })),
  () => routes.map(([a]) => search(`biz-${a}`, a, 'BUSINESS')),
  () => cities.flatMap(c => {
    const rows = load(`stay-${c.slug}`)?.list ?? [];
    return [3, 4, 5].filter(n => rows.filter(x => { const s = starOf(x); return s >= n && s < n + 1; }).length < FEW).map(n => stay(`star${n}-${c.slug}`, c, { starRating: STARS[n] }));
  }),
  () => cities.filter(guestHouses).filter(c => hotels(`star4-${c.slug}`).length < 20).map(c => stay(`star4-${c.slug}`, c, { starRating: STARS[4] })),
  () => Object.entries(WEEKENDS).flatMap(([k, day]) => cities.filter(c => c.popular).map(c => other(`${k}-${c.slug}`, c, day))),
  () => cities.filter(c => { const w = Object.keys(WEEKENDS).map(k => against(c, k)); return w.every(x => x !== null) && Math.max(...w) / Math.min(...w) >= 1.15; }).map(c => other(`wk3-${c.slug}`, c, THIRD_WEEKEND)),
  () => cities.filter(c => FEAST_IN_MARCH.includes(c.country)).map(c => other(`x03-${c.slug}`, c, SECOND_WEEK['03'])),
  () => cities.filter(c => ['osaka', 'bangkok', 'paris', 'danang'].includes(c.slug)).map(c => stay(`solo-${c.slug}`, c, { adultCount: 1 })),
  () => cities.filter(c => c.country === 'JP').flatMap(c => Object.entries(BLOSSOM).map(([k, day]) => other(`${k}-${c.slug}`, c, day))),
  ...Object.entries(MONTH_DAYS).map(([m, day]) => () => cities.map(c => other(`m${m}-${c.slug}`, c, day))),
  () => cities.flatMap(c => unusual(c).filter(m => !(c.country === 'JP' && `x${m}` in BLOSSOM)).map(m => other(`x${m}-${c.slug}`, c, SECOND_WEEK[m]))),
  () => cities.flatMap(c => apart(c).filter(m => !(c.country === 'JP' && `x${m}` in BLOSSOM)).map(m => other(`y${m}-${c.slug}`, c, THIRD_WEEK[m]))),
];

async function answer(job, size) {
  if (job.kind === 'calendar') {
    const r = await ask('flightsFareCalendar', { from: 'ICN', to: job.to, airlines: ['*'], period: job.period, international: true, maxResults: 180, ...job.more });
    const res = r.structuredContent?.result ?? {};
    return { r, count: res.items?.length ?? 0, data: { to: job.to, period: job.period, summary: res.summary, items: (res.items ?? []).map(x => [x.departureDate, x.totalPrice, x.airline, x.cardCode ?? '']) } };
  }
  if (job.kind === 'search') {
    const r = await ask('searchInternationalFlights', {
      tripType: 'ROUND_TRIP', origin: 'ICN', destination: job.to, departDate: SEARCH_DAY, returnDate: add(SEARCH_DAY, job.period - 1),
      passengers: { adults: 1, children: 0, infants: 0 }, cabinClass: job.cabin, maxResults: 250,
    });
    const res = r.structuredContent?.result ?? {};
    return { r, count: res.items?.length ?? 0, data: { to: job.to, period: job.period, cabin: job.cabin, summary: res.summary, items: (res.items ?? []).map(x => [x.airline?.code, x.price?.total, x.travelInfo?.stops, x.travelInfo?.totalDurationMinutes]) } };
  }
  const r = await ask('searchStays', { keyword: job.keyword, isDomestic: false, size, ...job.more });
  const pagination = r.structuredContent?.pagination; const rows = r.structuredContent?.stays ?? [];
  return { r, count: rows.length, missing: !rows.length && pagination?.totalCount > 0, data: { keyword: job.keyword, ...job.more, pagination, list: rows.map(s => [s.name, s.price ?? '', s.additionalPrice ?? '', s.rating ?? null, s.reviewCount ?? '', s.description ?? '']) } };
}

for (const [i, phase] of phases.entries()) {
  const jobs = phase().filter(j => !existsSync(file(j.key)));
  if (process.argv[3] === '--list') { console.log(`step ${i + 1}: ${jobs.length}  ${jobs.slice(0, 6).map(j => j.key).join(' ')}`); continue; }
  if (jobs.length) log(`step ${i + 1} of ${phases.length}: ${jobs.length} questions`);
  for (const job of jobs) {
    // Big answers fail now and then: an empty list with a total is asked again for fewer hotels.
    const sizes = [100, 50, 30, 20]; let size = 0;
    for (let tries = 0; tries < 7; tries++) {
      try {
        const { r, count, missing, data } = await answer(job, sizes[size]);
        if (r.limited) { log(`${job.key}: too fast, waiting a minute`); await sleep(63_000); continue; }
        if (missing && size < sizes.length - 1) { size++; continue; }
        save(job.key, { ...data, at: new Date().toISOString(), ...(r.isError ? { isError: true, note: JSON.stringify(r.content).slice(0, 300) } : {}) });
        log(`${new Date().toISOString()} ${job.key} ${count}`);
        break;
      } catch (e) { log(`${job.key}: ${e.message}`); await sleep(15_000); }
    }
  }
}
if (process.argv[3] !== '--list') log('done');
