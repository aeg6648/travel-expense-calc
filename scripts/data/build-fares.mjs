// Round-trip fares from Incheon. Reads the raw answers of collect.mjs, writes
//   src/data/fares.json        month medians and price levels per route, holiday
//                              effects per region (small enough for the browser)
//   src/data/fares-daily.json  every measured day per route (server only)
// Usage: node build-fares.mjs <raw dir> [src/data dir]
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { FIRST_DAY, SEARCH_DAY } from './dates.mjs';

const [,, raw, out] = process.argv;
export const ZONES = {
  jp: ['NRT', 'HND', 'KIX', 'FUK', 'CTS', 'OKA'],
  cn: ['TPE', 'KHH', 'HKG', 'PVG', 'PEK', 'TAO', 'DYG', 'UBN'],
  sea: ['BKK', 'HKT', 'CNX', 'DAD', 'HAN', 'SGN', 'CXR', 'PQC', 'SIN', 'CEB', 'KLO', 'MPH', 'MNL', 'DPS', 'KUL', 'BKI', 'GUM', 'SPN'],
  far: ['DEL', 'KTM', 'HNL', 'JFK', 'LAX', 'LAS', 'SFO', 'YVR', 'YYZ', 'CUN', 'SYD', 'MEL', 'BNE', 'AKL', 'ZQN', 'CDG', 'NCE', 'LHR', 'FCO', 'VCE', 'MXP', 'BCN', 'MAD', 'IST', 'BER', 'MUC', 'FRA', 'ZRH', 'PRG', 'ATH', 'JTR', 'AMS', 'DBV', 'ZAG', 'DXB', 'CAI', 'RAK'],
};
const FULL_SERVICE = new Set(['KE', 'OZ']);
/**
 * The winter timetable starts here. Low-cost airlines are not selling it yet, so on
 * near routes the calendar only shows the few full-service flights already on sale.
 */
const WINTER = '2027-10-31';
/** Nobody books a cheaper ticket that takes longer than this, both ways together. */
const MAX_MINUTES = 60 * 60;

const quantile = (a, p) => { const s = [...a].sort((x, y) => x - y); if (!s.length) return NaN; const i = (s.length - 1) * p; const lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
const med = a => quantile(a, 0.5);
const r2 = n => Math.round(n * 100) / 100;
const add = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const weekday = d => new Date(`${d}T00:00:00Z`).getUTCDay();
const read = k => { const f = path.join(raw, `${k}.json`); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
const calendar = k => { const j = read(k); return j ? { period: j.period, days: new Map(j.items.map(x => [x[0], x[1]])) } : null; };

// Days around holidays, and the summer weeks, say nothing about an ordinary day.
const SPECIAL = [['2026-12-19', '2027-01-05'], ['2027-02-03', '2027-02-11'], ['2027-02-26', '2027-03-01'], ['2027-04-28', '2027-05-06'], ['2027-05-12', '2027-05-15'], ['2027-06-04', '2027-06-06'], ['2027-07-16', '2027-08-20'], ['2027-09-09', '2027-09-17'], ['2027-10-01', '2027-10-11'], ['2027-12-18', '2028-01-05']];
const ordinary = d => !SPECIAL.some(([a, b]) => d >= a && d <= b);
// Departure days shown one by one on the holiday pages (HOLIDAY_TRIPS in src/lib/holiday-trips.ts), ordinary ones included.
const SHOWN = [['2027-02-03', '2027-02-11'], ['2027-02-24', '2027-03-03'], ['2027-04-28', '2027-05-06'], ['2027-05-11', '2027-05-17'], ['2027-07-14', '2027-07-21'], ['2027-08-11', '2027-08-18'], ['2027-09-09', '2027-09-17'], ['2027-09-30', '2027-10-12']];
const shown = d => SHOWN.some(([a, b]) => d >= a && d <= b);

const routes = {}; const daily = {}; const report = [];
for (const [zone, list] of Object.entries(ZONES)) for (const a of list) {
  const dir = calendar(`dir-${a}`); const all = calendar(`all-${a}`);
  if (!dir && !all) continue;
  const flights = (read(`srch-${a}`)?.items ?? []).map(([airline, price, stops, minutes]) => ({ airline, price, stops, minutes })).filter(f => f.price > 0);
  const nonstop = (dir?.days.size ?? 0) >= 10 || flights.some(f => f.stops === 0);
  // Near routes: people fly direct. Far: the calendar follows the cheaper tickets with a stop.
  const direct = zone !== 'far' && (dir?.days.size ?? 0) >= 30;
  const base = direct ? dir : all ?? dir;
  const later = calendar(`h2${direct ? 'dir' : 'all'}-${a}`) ?? calendar(`h2${direct ? 'all' : 'dir'}-${a}`);
  const days = new Map([...base.days, ...[...(later?.days ?? [])].filter(([d]) => !base.days.has(d))]);
  if (days.size < 10) { report.push(`${a} skipped: fares on ${days.size} days only`); continue; }

  const byMonth = Array.from({ length: 12 }, () => []);
  const counts = d => zone === 'far' || d < WINTER;
  for (const [d, p] of days) { if (!counts(d)) continue; const m = Number(d.slice(5, 7)) - 1; if (ordinary(d) || m === 6 || m === 7) byMonth[m].push(p); }
  const months = byMonth.map(v => (v.length >= 4 ? Math.round(med(v) / 1000) : null));

  // What a flexible traveller pays: the middle of the months, or of all days where few months are known.
  const knownMonths = months.filter(m => m !== null);
  const typical = Math.round(knownMonths.length >= 6 ? med(knownMonths) : med([...days].filter(([d]) => counts(d) && (ordinary(d) || days.size < 30)).map(([, p]) => p)) / 1000);

  // Three ways to fly on the same day, compared with the calendar of that day.
  const ref = days.get(SEARCH_DAY) ?? (months[2] ?? typical) * 1000;
  const ok = flights.filter(f => f.minutes <= MAX_MINUTES);
  const big = calendar(`fsc-${a}`);
  // The search calls some direct flights "1 stop" (Eastar to Bangkok, for one). Whoever is in the calendar of direct fares flies direct.
  const seen = {}; for (const k of ['dir', 'fsc']) for (const x of read(`${k}-${a}`)?.items ?? []) seen[x[2]] = (seen[x[2]] ?? 0) + 1;
  const nonstops = ok.filter(f => f.stops === 0 || (direct && seen[f.airline] >= 5));
  const usual = nonstops.length >= (direct ? 1 : 3) ? nonstops : ok;
  const own = nonstops.filter(f => FULL_SERVICE.has(f.airline));
  let styles = null; let mid = false;
  // Business class of the same day: Korean Air or Asiana direct, else the middle of all airlines. One or two odd tickets are no price level: not offered.
  const front = (read(`biz-${a}`)?.items ?? []).map(([airline, price, stops, minutes]) => ({ airline, price, stops, minutes })).filter(f => f.price > 0 && f.minutes <= MAX_MINUTES);
  const frontOwn = front.filter(f => f.stops === 0 && FULL_SERVICE.has(f.airline));
  const biz = frontOwn.length || front.length >= 3 ? r2(med((frontOwn.length ? frontOwn : front).map(f => f.price)) / ref) : null;
  // Korean Air and Asiana direct on every day of half a year, against the calendar of the same day.
  const pairs = [...(big?.days ?? [])].filter(([d]) => ordinary(d) && base.days.has(d)).map(([d, p]) => p / base.days.get(d));
  const ownLevel = pairs.length >= 20 ? med(pairs) : null;
  // A day without a direct flight, or with a handful of flights, says nothing about the levels of a route.
  if (usual.length && (direct ? nonstops.length > 0 && dir.days.has(SEARCH_DAY) : ok.length >= 5)) {
    const cheap = Math.min(...(direct ? nonstops : ok).map(f => f.price)) / ref;
    mid = usual === nonstops;
    // Nobody pays a middling price for a stop when the big airlines fly direct for less.
    const middle = Math.max(Math.min(med(usual.map(f => f.price)) / ref, ownLevel ?? Infinity), cheap);
    const top = Math.max(ownLevel ?? (own.length ? med(own.map(f => f.price)) / ref : quantile(usual.map(f => f.price), 0.8) / ref), middle);
    styles = [cheap, middle, top].map(r2);
  }
  routes[a] = { zone, nights: base.period - 1, direct, nonstop, typical, months, styles, mid, own: ownLevel !== null, biz };
  const last = [...days.keys()].sort().at(-1); let s = '';
  for (let d = FIRST_DAY; d <= last; d = add(d, 1)) { const p = days.get(d); s += p ? Math.min(46655, Math.round(p / 1000)).toString(36).padStart(3, '0') : '---'; }
  daily[a] = { nights: base.period - 1, direct, days: s };
  report.push(`${a} ${direct ? 'direct' : nonstop ? 'any*  ' : 'any   '} ${String(days.size).padStart(3)} days | ${months.map(m => String(m ?? '-').padStart(4)).join(' ')} | flights ${String(ok.length).padStart(3)} direct ${String(nonstops.length).padStart(3)} KE/OZ ${String(own.length).padStart(2)} | ref ${Math.round(ref / 1000)} | ${styles ? styles.map(x => x.toFixed(2)).join(' ') + ' = ' + styles.map(x => Math.round(x * ref / 1000)).join(' / ') : 'no search'} biz ${biz ? Math.round(biz * ref / 1000) : '-'}`);
}
// Routes whose day could not be searched: the usual distances of their region.
for (const zone of Object.keys(ZONES)) {
  const all = Object.values(routes).filter(r => r.zone === zone); const known = all.filter(r => r.styles);
  const usual = [0, 1, 2].map(i => r2(med(known.map(r => r.styles[i])) || 1));
  // The same where the cheap seats of that day were gone: more than 1.6 times the usual distance.
  for (const r of known) r.styles = r.styles.map((x, i) => (i && x > usual[i] * 1.6 && !(i === 2 && r.own) ? usual[i] : x)).map((x, i, s) => Math.max(...s.slice(0, i + 1)));
  for (const r of all) if (!r.styles) { r.styles = usual; r.mid = r.direct; }
}

// Fare of each day compared with an ordinary day of its month, per region.
const days = {}; const week = {}; const season = {};
for (const [zone, list] of [...Object.entries(ZONES), ['all', [...ZONES.jp, ...ZONES.cn, ...ZONES.sea]]]) {
  const special = {}; const byWeekday = Array.from({ length: 7 }, () => []); const byMonth = Array.from({ length: 12 }, () => []);
  for (const a of list) {
    const m = routes[a]?.months; if (!m) continue;
    const { typical } = routes[a];
    m.forEach((v, i) => { if (v !== null) byMonth[i].push(v / typical); });
    const s = daily[a].days;
    for (let i = 0; i * 3 < s.length; i++) {
      const v = s.slice(i * 3, i * 3 + 3); if (v === '---') continue;
      const d = add(FIRST_DAY, i); if (routes[a].zone !== 'far' && d >= WINTER) continue; const b = m[Number(d.slice(5, 7)) - 1]; if (!b) continue;
      const x = parseInt(v, 36) / b;
      if (ordinary(d)) byWeekday[weekday(d)].push(x);
      if (!ordinary(d) || shown(d)) (special[d] ??= []).push(x);
    }
  }
  week[zone] = byWeekday.map(v => (v.length ? r2(med(v)) : 1));
  season[zone] = byMonth.map(v => (v.length >= 2 ? r2(med(v)) : null));
  for (const [d, v] of Object.entries(special)) if (v.length >= 3) (days[d] ??= {})[zone] = r2(med(v));
}

const checkedAt = readdirSync(raw).filter(f => /^(all|dir)-/.test(f)).map(f => new Date(Date.parse(read(f.slice(0, -5)).at) + 9 * 36e5).toISOString().slice(0, 10)).sort().at(-1);
if (out) {
  writeFileSync(path.join(out, 'fares.json'), JSON.stringify({ checkedAt, routes, week, days: Object.fromEntries(Object.entries(days).sort()), season }));
  writeFileSync(path.join(out, 'fares-daily.json'), JSON.stringify({ checkedAt, from: FIRST_DAY, routes: daily }));
  for (const f of ['fares.json', 'fares-daily.json']) console.log(f, readFileSync(path.join(out, f)).length, 'bytes');
}
console.log(report.join('\n')); console.log('week', JSON.stringify(week)); console.log('season', JSON.stringify(season));
for (const d of ['2027-01-01', '2027-02-05', '2027-02-06', '2027-04-30', '2027-08-01', '2027-09-11', '2027-09-14', '2027-10-02', '2027-10-09', '2027-12-24']) console.log(d, JSON.stringify(days[d]));
