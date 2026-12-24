// Revised Romanization of Korean (the official system since 2000), for hotel
// names that foreign visitors cannot read. It writes down how a name sounds;
// it does not translate, so the Korean name always has to stay next to it.
//
// Covers the sound changes the standard asks for between syllables: linking,
// nasalisation, ㄴ/ㄹ becoming ll, aspiration with ㅎ. Compound-word changes
// that need a dictionary (꽃잎) are not covered.

const INITIAL = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const VOWEL = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];

// Index of each initial consonant that the rules below talk about.
const [I_G, I_N, I_D, I_R, I_M, I_NONE, I_J, I_H] = [0, 2, 3, 5, 6, 11, 12, 18];

/** Final consonants: sound before a consonant or at the end, and what links to a following vowel. */
const FINAL: { stop: string; keep: string; link: string }[] = [
  { stop: '', keep: '', link: '' },
  { stop: 'k', keep: '', link: 'g' }, { stop: 'k', keep: '', link: 'kk' }, { stop: 'k', keep: 'k', link: 's' },
  { stop: 'n', keep: '', link: 'n' }, { stop: 'n', keep: 'n', link: 'j' }, { stop: 'n', keep: '', link: 'n' },
  { stop: 't', keep: '', link: 'd' },
  { stop: 'l', keep: '', link: 'r' }, { stop: 'k', keep: 'l', link: 'g' }, { stop: 'm', keep: 'l', link: 'm' }, { stop: 'l', keep: 'l', link: 'b' },
  { stop: 'l', keep: 'l', link: 's' }, { stop: 'l', keep: 'l', link: 't' }, { stop: 'p', keep: 'l', link: 'p' }, { stop: 'l', keep: '', link: 'r' },
  { stop: 'm', keep: '', link: 'm' },
  { stop: 'p', keep: '', link: 'b' }, { stop: 'p', keep: 'p', link: 's' },
  { stop: 't', keep: '', link: 's' }, { stop: 't', keep: '', link: 'ss' },
  { stop: 'ng', keep: 'ng', link: '' },
  { stop: 't', keep: '', link: 'j' }, { stop: 't', keep: '', link: 'ch' }, { stop: 'k', keep: '', link: 'k' }, { stop: 't', keep: '', link: 't' }, { stop: 'p', keep: '', link: 'p' },
  { stop: '', keep: '', link: '' },
];
/** Finals that contain ㅎ and turn a following ㄱ, ㄷ, ㅈ into k, t, ch. */
const WITH_H = [6, 15, 27];

const syllable = (ch: string): [number, number, number] | null => {
  const n = ch.charCodeAt(0) - 0xac00;
  return n >= 0 && n < 11172 ? [Math.floor(n / 588), Math.floor((n % 588) / 28), n % 28] : null;
};

function word(chars: string): string {
  const parts = [...chars].map(syllable);
  let out = '';
  let head: string | null = null; // the initial of the next syllable when the final changed it
  parts.forEach((p, i) => {
    if (!p) return;
    const [ini, vow, fin] = p;
    out += (head ?? INITIAL[ini]) + VOWEL[vow];
    head = null;
    const next = parts[i + 1];
    if (!next) { out += FINAL[fin].stop; return; }
    const n = next[0];
    let end = FINAL[fin].stop;
    if (WITH_H.includes(fin) && (n === I_G || n === I_D || n === I_J)) {
      head = n === I_G ? 'k' : n === I_D ? 't' : 'ch';
      end = fin === 27 ? '' : end;
    } else if (n === I_NONE && fin > 0) {
      end = FINAL[fin].keep;
      head = FINAL[fin].link;
      if (fin === 21) head = '';
      // 같이: ㄷ, ㅌ before 이 soften.
      if (next[1] === 20 && (fin === 7 || fin === 25)) head = fin === 7 ? 'j' : 'ch';
    } else if (n === I_N || n === I_M) {
      if (end === 'k') end = 'ng';
      else if (end === 't') end = 'n';
      else if (end === 'p') end = 'm';
      else if (end === 'l' && n === I_N) head = 'l';
    } else if (n === I_R) {
      if (end === 'l') head = 'l';
      else if (end === 'n') { end = 'l'; head = 'l'; }
      else if (end !== '') {
        head = 'n';
        if (end === 'k') end = 'ng';
        else if (end === 't') end = 'n';
        else if (end === 'p') end = 'm';
      }
    } else if (n === I_H && fin === 27) {
      end = '';
    }
    out += end;
  });
  return out ? out[0].toUpperCase() + out.slice(1) : '';
}

// English words and brand names that hotels write in Hangul. Spelled by sound
// they are unreadable (스테이 = "Seutei"), so they go back to their own spelling.
const LOANWORDS: Record<string, string> = {
  게스트하우스: 'Guesthouse', 그랜드: 'Grand', 글래드: 'GLAD', 나인트리: 'Nine Tree', 노보텔: 'Novotel', 라마다: 'Ramada', 랜딩: 'Landing',
  레지던스: 'Residence', 롯데: 'Lotte', 리버: 'River', 리조트: 'Resort', 마리나: 'Marina', 메리어트: 'Marriott', 베스트웨스턴: 'Best Western',
  부티크: 'Boutique', 비즈니스: 'Business', 비치: 'Beach', 빌라: 'Villa', 센트럴: 'Central', 쉐라톤: 'Sheraton', 스위츠: 'Suites', 스위트: 'Suite',
  스타일: 'Style', 스테이: 'Stay', 시티: 'City', 신라스테이: 'Shilla Stay', 아파트먼트: 'Apartment', 앰배서더: 'Ambassador', 오션: 'Ocean', 웨스틴: 'Westin',
  이비스: 'ibis', 인터컨티넨탈: 'InterContinental', 켄싱턴: 'Kensington', 코트야드: 'Courtyard', 타워: 'Tower', 토요코인: 'Toyoko Inn',
  파라다이스: 'Paradise', 파크: 'Park', 팰리스: 'Palace', 펜션: 'Pension', 풀빌라: 'Pool Villa', 프리미어: 'Premier', 플라자: 'Plaza',
  하얏트: 'Hyatt', 하우스: 'House', 호스텔: 'Hostel', 호텔: 'Hotel', 홀리데이인: 'Holiday Inn', 힐튼: 'Hilton',
};
/** Only as a word of their own; inside a longer word they mean something else. */
const WHOLE: Record<string, string> = { 더: 'The', 바이: 'by', 앤: '&', 앤드: '&', 인: 'Inn' };
const LOAN = new RegExp(`(${Object.keys(LOANWORDS).sort((a, b) => b.length - a.length).join('|')})`);

/** "토요코인 부산 해운대" → "Toyoko Inn Busan Haeundae". */
export function readableName(name: string): string {
  return name.replace(/[가-힣]+/g, (w, at: number) => {
    if (WHOLE[w]) return WHOLE[w];
    const parts = w.split(LOAN).filter(Boolean);
    const glued = at > 0 && /[0-9A-Za-z]/.test(name[at - 1]);
    const text = parts.map(p => LOANWORDS[p] ?? word(p)).join(' ');
    return glued ? ` ${text}` : text;
  }).replace(/\s+/g, ' ').trim();
}

/** "해운대 3번가" → "Haeundae 3beonga". Anything that is not Hangul stays as it is. */
export function romanize(text: string): string {
  return text.replace(/[가-힣]+/g, (w, at: number) => {
    const r = word(w);
    // After a digit or letter it is the same word: 3번가 → 3beonga.
    return at > 0 && /[0-9A-Za-z]/.test(text[at - 1]) ? r[0].toLowerCase() + r.slice(1) : r;
  });
}
