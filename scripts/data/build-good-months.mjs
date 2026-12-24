// Writes src/data/good-months.json: the months in which the usual weather of a
// city suits a trip best. Usage: node scripts/data/build-good-months.mjs
//
// Each month gets a score from the 30-year normals in climate.json: degrees the
// average high is below 20 (x 1.3) or above 28 (x 1.5), plus the number of wet
// days. A month counts when it is close to the best one: within 3.5 points, or
// within 30% of the distance to the worst month where the year is less even.
// Six months at most, unless the whole year is much the same (Sydney, Hawaii).
// Months of the Japanese rainy season and months with a typhoon or more in a
// usual year never count (lib/nature.ts), nor do months too cold to be outside all
// day or without a cool night, in places that have milder seasons.
import { readFileSync, writeFileSync } from 'node:fs';
const C = JSON.parse(readFileSync('src/data/climate.json', 'utf8'));
// Delhi and two cities in New Zealand publish rain in mm only: about 9 mm fall on a wet day.
const wetOf = (c, m) => (c.wet ? c.wet[m] : Math.min(20, c.mm[m] / 9));
const score = (c, m) => Math.max(0, 20 - c.hi[m]) * 1.3 + Math.max(0, c.hi[m] - 28) * 1.5
  // Some services count a day from 0.1 mm on: more days for the same weather.
  + wetOf(c, m) * (c.wetFrom === 1 || !c.wet ? 1 : 0.8);
const swing = c => Math.max(...c.hi) - Math.min(...c.hi);
const harsh = (c, m) => swing(c) >= 15 && (c.hi[m] < 12 || (c.hi[m] >= 31 && c.lo[m] >= 23));
const NOT = { tokyo: [6, 7, 9], osaka: [6, 7, 9], kyoto: [6, 7, 9], fukuoka: [6, 7, 8, 9], okinawa: [5, 6, 7, 8, 9, 10] };
const out = {};
for (const [slug, c] of Object.entries(C)) {
  const all = Array.from({ length: 12 }, (_, m) => [m, score(c, m)]);
  const fine = all.filter(x => !NOT[slug]?.includes(x[0] + 1) && !harsh(c, x[0]));
  const best = Math.min(...fine.map(x => x[1]));
  const range = Math.max(...all.map(x => x[1])) - best;
  out[slug] = fine.filter(x => x[1] <= best + Math.max(3.5, 0.3 * range)).sort((a, b) => a[1] - b[1]).slice(0, range < 6 ? 12 : 6).map(x => x[0] + 1).sort((a, b) => a - b);
}
writeFileSync('src/data/good-months.json', `{\n${Object.entries(out).map(([k, v]) => `  "${k}": [${v.join(', ')}]`).join(',\n')}\n}\n`);
console.log(Object.keys(out).length, 'cities');
