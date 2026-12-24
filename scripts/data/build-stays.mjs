// Hotel rates per city: one room for two adults, one night, taxes included.
// Reads the raw answers of collect.mjs (stay-* for 9 March 2027, m01-* to m12-* for
// the other months, x01-* to x12-* for a second week of a month, star3-* to star5-*
// where a class had few hotels, wk-* to wk3-* for weekends, solo-* for one guest),
// writes src/data/stays.json.
// Usage: node build-stays.mjs <raw dir> <src/data dir>
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [,, raw, out] = process.argv;
const round = (n, to = 1) => Math.round(n / to) * to;
/** Quantile of a list. */
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); if (!s.length) return NaN; const i = (s.length - 1) * p; const lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
const won = s => { const m = String(s ?? '').replace(/,/g, '').match(/(\d+)\s*원/); return m ? Number(m[1]) : null; };
const read = key => {
  const f = path.join(raw, key + '.json'); if (!existsSync(f)) return [];
  return JSON.parse(readFileSync(f, 'utf8')).list.map(([name, price, tax, rating,, desc]) => ({ name, p: won(tax) ?? won(price), star: Number(String(desc).match(/([\d.]+)성급/)?.[1] ?? 0), rating: rating ?? 0 })).filter(x => x.p);
};
const src = readFileSync(path.join(here, '..', '..', 'src', 'lib', 'destinations.ts'), 'utf8');
const cities = [...src.matchAll(/slug: '([a-z]+)'.*?countryCode: '([A-Z]{2})'/g)].map(m => ({ slug: m[1], country: m[2] }));

const ENOUGH = 5;
const tiers = {}; const notes = [];
for (const { slug } of cities) {
  const base = read(`stay-${slug}`); if (base.length < 10) { notes.push(`${slug}: only ${base.length}`); continue; }
  const add = n => { const m = new Map(base.map(x => [x.name, x])); for (const x of read(`star${n}-${slug}`)) m.set(x.name, x); return [...m.values()]; };
  const mid = [...new Map([...add(3), ...add(4)].map(x => [x.name, x])).values()];
  const three = add(3).filter(x => x.star >= 3 && x.star < 4).map(x => x.p); const four = add(4).filter(x => x.star >= 4 && x.star < 5).map(x => x.p); const five = add(5).filter(x => x.star >= 5).map(x => x.p);
  // Budget: the cheaper quarter of places up to 3.5 stars that guests rate 4 or better.
  const plain = mid.filter(x => x.star < 4 && x.rating >= 4).map(x => x.p);
  const s3 = q(three, 0.5), s4 = q(four, 0.5);
  // Standard: halfway between a normal 3-star and a normal 4-star hotel.
  const standard = three.length >= ENOUGH && four.length >= ENOUGH ? (s3 + s4) / 2 : q(base.filter(x => x.star >= 3 && x.star < 5).map(x => x.p), 0.5);
  const budget = Math.min(q(plain.length >= ENOUGH ? plain : base.map(x => x.p), 0.25), standard * 0.85);
  const fourStar = Math.max(four.length >= ENOUGH ? s4 : standard * 1.15, standard);
  const luxury = five.length >= ENOUGH ? Math.max(q(five, 0.5), fourStar) : null;
  tiers[slug] = { budget, standard, fourStar, luxury, n: base.length, n3: three.length, n4: four.length, n5: five.length, s3, s4 };
}
// Where too few five-star hotels are listed: the usual distance to the standard price.
const usual = q(Object.values(tiers).filter(t => t.luxury).map(t => t.luxury / t.standard), 0.5);
for (const [slug, t] of Object.entries(tiers)) if (!t.luxury) { t.luxury = Math.max(t.standard * usual, t.fourStar); t.guess = true; notes.push(`${slug}: ${t.n5} five-star hotels, luxury = standard x ${usual.toFixed(2)}`); }

// Same hotels, other question: one guest instead of two; Friday to Monday instead of Tuesday to Friday;
// another month. Only places with stars: Korean guest houses ask the same price all year, and they fill
// the first pages of Paris, London or Rome.
const march = slug => new Map(['stay', 'star3', 'star4', 'star5'].flatMap(k => read(`${k}-${slug}`)).filter(x => x.star).map(x => [x.name, x.p]));
const pairs = (slug, key) => { const m = march(slug); return read(`${key}-${slug}`).filter(x => m.has(x.name)).map(x => x.p / m.get(x.name)); };
const soloAll = cities.flatMap(c => pairs(c.slug, 'solo'));
const solo = soloAll.length ? round(q(soloAll, 0.5) * 100) / 100 : 1;
/** Fewer hotels than this in both answers say nothing. */
const SAME = 8;
const weekend = {}; const byCountry = {};
const week = (slug, key) => { const r = pairs(slug, key); return r.length >= SAME ? [q(r, 0.5)] : []; };
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
// Of three weekends the middle one, of two their average.
for (const c of cities) { const w = ['wk', 'wk2', 'wk3'].flatMap(k => week(c.slug, k)); if (w.length) (byCountry[c.country] ??= []).push(q(w, 0.5)); }
for (const [k, v] of Object.entries(byCountry)) weekend[k] = round(q(v, 0.5) * 100) / 100;
// Same hotels, other months: ordinary Tuesdays to Fridays, against March. Where two weeks of a month
// were looked up, the month is the average of both; of three it is the middle one.
// The rates kept are those of the middle of the year; every month is a share of that.
const months = {}; const gaps = {};
for (const c of cities) {
  const t = tiers[c.slug]; if (!t) continue;
  const seen = Array.from({ length: 12 }, (_, i) => {
    const m = String(i + 1).padStart(2, '0'); const weeks = [...(i === 2 ? [1] : week(c.slug, `m${m}`)), ...week(c.slug, `x${m}`), ...week(c.slug, `y${m}`)];
    return weeks.length > 2 ? q(weeks, 0.5) : weeks.length ? mean(weeks) : null;
  });
  if (seen.filter(x => x !== null).length < 4) { notes.push(`${c.slug}: ${seen.filter(x => x !== null).length} months only`); continue; }
  // A month nobody looked up lies between the months around it.
  const next = (i, step) => { for (let k = 1; k <= 12; k++) { const j = (i + step * k + 144) % 12; if (seen[j] !== null) return [seen[j], k]; } };
  const all = seen.map((x, i) => { if (x !== null) return x; const [a, da] = next(i, -1), [b, db] = next(i, 1); return (a * db + b * da) / (da + db); });
  const mid = q(all, 0.5);
  for (const k of ['budget', 'standard', 'fourStar', 'luxury']) t[k] *= mid;
  months[c.slug] = all.map(x => round((x / mid) * 100) / 100);
  const open = seen.flatMap((x, i) => (x === null ? [i] : [])); if (open.length) gaps[c.slug] = open;
}
weekend[''] = Object.keys(byCountry).length ? round(q(Object.values(byCountry).flat(), 0.5) * 100) / 100 : 1;

const files = readdirSync(raw).filter(f => /^(stay|[mxy]\d\d)-/.test(f));
const checkedAt = files.map(f => { const j = JSON.parse(readFileSync(path.join(raw, f), 'utf8')); return new Date(Date.parse(j.at) + 9 * 36e5).toISOString().slice(0, 10); }).sort().at(-1);
const data = { checkedAt, solo, weekend, months, gaps, cities: Object.fromEntries(Object.entries(tiers).map(([s, t]) => [s, [t.budget, t.standard, t.fourStar, t.luxury].map(x => Math.round(x / 1000))])) };
if (out) writeFileSync(path.join(out, 'stays.json'), JSON.stringify(data));
for (const [s, t] of Object.entries(tiers)) console.log(`${s.padEnd(13)} ${[t.budget, t.standard, t.fourStar, t.luxury].map(x => String(Math.round(x / 1000)).padStart(5)).join('')}${t.guess ? '*' : ' '} | 3성 ${Math.round(t.s3 / 1000)} (${t.n3}) 4성 ${Math.round(t.s4 / 1000)} (${t.n4}) 5성 (${t.n5}) of ${t.n}`);
for (const [s, m] of Object.entries(months)) console.log(s.padEnd(13), m.map((x, i) => (gaps[s]?.includes(i) ? `(${x.toFixed(2)})` : ` ${x.toFixed(2)} `)).join(' '));
console.log('solo', solo, soloAll.length, 'weekend', JSON.stringify(weekend)); console.log(notes.join('\n'));
