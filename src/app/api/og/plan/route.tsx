import { ImageResponse } from 'next/og';
import { CITIES } from '@/lib/destinations';
import { decodePlan, computePlan, encodePlan, planName, FLIGHT_CLASSES, HOTEL_TIERS } from '@/lib/plan';

export const runtime = 'nodejs';

const FONT_WAIT = 3000;

/** Every letter the picture can hold. One font for all plans, so it is fetched once per server and not per picture. */
const LETTERS = [...new Set([
  ...CITIES.map(c => c.nameKR), ...FLIGHT_CLASSES.map(c => c.label), ...HOTEL_TIERS.map(h => h.label),
  'TRIP-B 트립비 여행 예산 항공 숙소 식비 쇼핑 박 일 명 1인 만원 중 남음 예산보다 초과', '0123456789,.()·-',
].join(''))].sort().join('');

let font: Promise<ArrayBuffer | null> | null = null;
/** null when it cannot be had right now; the next picture tries again. */
function loadFont(): Promise<ArrayBuffer | null> {
  font ??= fetchFont().then(f => { if (!f) font = null; return f; });
  return font;
}

async function fetchFont(): Promise<ArrayBuffer | null> {
  try {
    const signal = AbortSignal.timeout(FONT_WAIT);
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@800&text=${encodeURIComponent(LETTERS)}`, { signal })).text();
    const m = css.match(/src: url\((.+?)\) format\('(opentype|truetype|woff)'\)/);
    if (!m) return null;
    const res = await fetch(m[1], { signal });
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

const man = (n: number) => `${Math.round(n / 10000).toLocaleString('ko-KR')}만원`;
const redirect = (to: string | URL, cache: string) => new Response(null, { status: 302, headers: { Location: to.toString(), 'Cache-Control': cache } });

// The picture shown when a plan is shared. One address per plan: anything else
// (notes, unknown or odd values) is sent to that address, so that a made-up
// query cannot have the same picture drawn again and again.
export async function GET(req: Request) {
  const here = new URL(req.url);
  const plan = decodePlan(here.searchParams);
  if (!plan) return redirect(new URL('/og-image.png', here), 'public, s-maxage=86400');
  const query = encodePlan(plan, { memos: false });
  if (here.searchParams.toString() !== query) return redirect(new URL(`/api/og/plan?${query}`, here), 'public, s-maxage=86400');

  const t = computePlan(plan);
  const rows = [
    ['항공', `${man(t.flight)} (${FLIGHT_CLASSES.find(c => c.id === plan.flightClass)?.label ?? ''})`],
    ['숙소', `${man(t.hotel)} (${HOTEL_TIERS[plan.hotelTier]?.label ?? ''})`],
    ['식비', man(t.food)],
    ['쇼핑', man(t.shopping)],
  ];
  const title = planName(plan);
  const total = man(t.total);
  const per = `1인 ${man(t.perPerson)}`;
  const status = plan.budget > 0 ? (t.remaining >= 0 ? `예산 ${man(plan.budget)} 중 ${man(t.remaining)} 남음` : `예산보다 ${man(-t.remaining)} 초과`) : '';

  const letters = await loadFont();
  // Without the font every Korean letter would be an empty box.
  if (!letters) return redirect(new URL('/og-image.png', here), 'no-store');

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 64, background: 'linear-gradient(135deg, #0f172a 0%, #312e81 100%)', color: 'white', fontFamily: 'NotoKR' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 28, color: '#a5b4fc' }}>TRIP-B 트립비 여행 예산</div>
          <div style={{ fontSize: 64, marginTop: 12 }}>{title}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: total.length > 7 ? 92 : 112, lineHeight: 1 }}>{total}</div>
            <div style={{ fontSize: 36, color: '#c7d2fe', marginTop: 12 }}>{per}</div>
            {status ? <div style={{ fontSize: 30, color: t.remaining >= 0 ? '#6ee7b7' : '#fda4af', marginTop: 12 }}>{status}</div> : null}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 30, color: '#e2e8f0' }}>
            {rows.map(([k, v]) => (
              <div key={k} style={{ display: 'flex', marginTop: 8 }}>
                <span style={{ color: '#94a3b8', width: 90 }}>{k}</span>
                <span>{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [{ name: 'NotoKR', data: letters, weight: 800, style: 'normal' }],
      headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=604800' },
    },
  );
}
