import { ImageResponse } from 'next/og';
import { decodePlan, computePlan, FLIGHT_CLASSES, HOTEL_TIERS } from '@/lib/plan';
import { getCity } from '@/lib/destinations';

export const runtime = 'nodejs';

async function loadFont(text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@800&text=${encodeURIComponent(text)}`)).text();
    const m = css.match(/src: url\((.+?)\) format\('(opentype|truetype|woff)'\)/);
    if (!m) return null;
    const res = await fetch(m[1]);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

const man = (n: number) => `${Math.round(n / 10000).toLocaleString('ko-KR')}만원`;

export async function GET(req: Request) {
  const plan = decodePlan(new URL(req.url).searchParams);
  const city = plan ? getCity(plan.city) : undefined;
  const t = plan ? computePlan(plan) : null;

  const title = plan && city ? `${city.nameKR} ${plan.nights}박 ${plan.nights + 1}일 · ${plan.adults}명` : '여행 예산 시뮬레이터';
  const total = t ? man(t.total) : '';
  const per = t && plan ? `1인 ${man(t.perPerson)}` : '';
  const rows = t && plan ? [
    ['항공', `${man(t.flight)} (${FLIGHT_CLASSES.find(c => c.id === plan.flightClass)?.label ?? ''})`],
    ['숙소', `${man(t.hotel)} (${HOTEL_TIERS[plan.hotelTier]?.label ?? ''})`],
    ['식비', man(t.food)],
    ['쇼핑', man(t.shopping)],
  ] : [];
  const status = t && plan && plan.budget > 0 ? (t.remaining >= 0 ? `예산 ${man(plan.budget)} 중 ${man(t.remaining)} 남음` : `예산보다 ${man(-t.remaining)} 초과`) : '';

  const allText = [title, total, per, status, 'TRIP-B 트립비 여행 예산', ...rows.flat()].join('');
  const font = await loadFont(allText + '0123456789만원박일명,()·');

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 64, background: 'linear-gradient(135deg, #0f172a 0%, #312e81 100%)', color: 'white', fontFamily: font ? 'NotoKR' : 'sans-serif' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 28, color: '#a5b4fc' }}>TRIP-B 트립비 여행 예산</div>
          <div style={{ fontSize: 64, marginTop: 12 }}>{title}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 112, lineHeight: 1 }}>{total}</div>
            <div style={{ fontSize: 36, color: '#c7d2fe', marginTop: 12 }}>{per}</div>
            {status ? <div style={{ fontSize: 30, color: t && t.remaining >= 0 ? '#6ee7b7' : '#fda4af', marginTop: 12 }}>{status}</div> : null}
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
      fonts: font ? [{ name: 'NotoKR', data: font, weight: 800, style: 'normal' }] : undefined,
      headers: { 'Cache-Control': 'public, s-maxage=86400, immutable' },
    },
  );
}
