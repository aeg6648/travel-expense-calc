// Finds a destination from what a visitor typed, or from a mistyped address.
// Holds no data itself, so the browser only gets the short list it is given
// (allPlaces() in seo.ts).

export interface Place {
  href: string;
  /** "오사카", "일본" */
  name: string;
  /** The country of a city, or "나라 전체". */
  note: string;
  flag: string;
  /** Every spelling that should find it: Korean, English, address, code. */
  words: string[];
}

export const plain = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** Number of single-letter changes between two words, up to `limit` + 1. */
function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** How many letters may be wrong. A Korean letter carries a whole syllable. */
function typosAllowed(word: string): number {
  const korean = /\p{Script=Hangul}/u.test(word);
  if (korean) return word.length >= 3 ? 1 : 0;
  return word.length >= 8 ? 2 : word.length >= 5 ? 1 : 0;
}

/** 0 = the same word, 1 = starts with it, 2 = contains it, 3 = a typo, 4 = no match. */
function rank(place: Place, query: string): number {
  let best = 4;
  const typos = typosAllowed(query);
  for (const word of place.words) {
    if (word === query) return 0;
    if (word.startsWith(query)) best = Math.min(best, 1);
    else if (query.length >= 2 && word.includes(query)) best = Math.min(best, 2);
    else if (best > 3 && typos > 0 && distance(word, query, typos) <= typos) best = 3;
  }
  return best;
}

export function searchPlaces(places: Place[], text: string, max = 8): Place[] {
  // "오사카 여행 경비" should find the same as "오사카".
  const query = plain(text.normalize('NFC').replace(/여행|경비|비용|예산|물가/g, ' '));
  if (!query) return [];
  return places
    .map((place, i) => {
      // "일본" finds the country first and then its cities.
      const score = Math.min(rank(place, query), plain(place.note) === query ? 2 : 4);
      return { place, i, score };
    })
    .filter(x => x.score < 4)
    .sort((a, b) => a.score - b.score || a.i - b.i)
    .slice(0, max)
    .map(x => x.place);
}

/** Places whose name (or nearly their name) is part of an address. */
export function guessPlaces(places: Place[], path: string, max = 3): Place[] {
  let text = path;
  try { text = decodeURIComponent(path); } catch { /* broken escape: read it as it is */ }
  const found = new Map<string, { place: Place; score: number }>();
  const [root = '', ...rest] = text.split('/').filter(Boolean);
  for (const part of [root, ...rest.flatMap(p => [p, ...p.split(/[-_+.,\s]+/)])]) {
    const word = plain(part);
    if (word.length < 2) continue;
    for (const place of places) {
      const score = rank(place, word);
      // A few letters inside a longer name are not a hint ("cost" in "costa").
      if (score !== 0 && score !== 3 && !(score === 1 && word.length >= 4)) continue;
      const known = found.get(place.href);
      if (!known || score < known.score) found.set(place.href, { place, score });
    }
  }
  const all = [...found.values()].sort((a, b) => a.score - b.score);
  return all.filter(x => x.score === all[0].score).slice(0, max).map(x => x.place);
}