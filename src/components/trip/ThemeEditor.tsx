'use client';

import { useState } from 'react';
import { Field, Group, inputCls, Panel, plainBtn } from '@/components/trip/ui';
import { getCountryPhoto } from '@/lib/country-photos';
import { getCountryByCode } from '@/lib/travel-data';
import { pictureUrl } from '@/lib/trips/clean';
import { COLOR_THEMES, PHOTO_THEMES } from '@/lib/trips/theme';
import type { Trip, TripTheme } from '@/lib/trips/types';

export default function ThemeEditor({ trip, onChange, onClose }: { trip: Trip; onChange: (theme: TripTheme | undefined) => void; onClose: () => void }) {
  const [url, setUrl] = useState('');
  const [wrong, setWrong] = useState(false);
  const { theme } = trip;
  const own = getCountryPhoto(trip.countryCode)?.url;
  const photos = [...(own ? [{ label: `${getCountryByCode(trip.countryCode)?.nameKR ?? ''} 사진`, url: own }] : []), ...PHOTO_THEMES];
  const frame = (on: boolean) => `rounded-lg border-2 transition-colors ${on ? 'border-indigo-300 ring-2 ring-indigo-400' : 'border-slate-600 hover:border-slate-400'}`;
  return (
    <Panel title="배경 바꾸기" onClose={onClose}>
      <Group label="사진">
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {photos.map(p => {
            const on = theme?.kind === 'photo' && theme.url === p.url;
            return <button key={p.url} type="button" data-u="theme_set" data-v="photo" aria-pressed={on} aria-label={`배경 사진: ${p.label}`} onClick={() => onChange({ kind: 'photo', url: p.url })} className={`aspect-video bg-slate-700 bg-cover bg-center ${frame(on)}`} style={{ backgroundImage: `url("${p.url}")` }} />;
          })}
        </div>
      </Group>
      <Group label="색">
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {COLOR_THEMES.map(c => {
            const on = theme?.kind === 'color' && theme.from === c.from && theme.to === c.to;
            return <button key={c.label} type="button" data-u="theme_set" data-v="color" aria-pressed={on} aria-label={`배경 색: ${c.label}`} onClick={() => onChange({ kind: 'color', from: c.from, to: c.to })} className={`h-10 ${frame(on)}`} style={{ backgroundImage: `linear-gradient(135deg, ${c.from}, ${c.to})` }} />;
          })}
        </div>
      </Group>
      <form onSubmit={e => { e.preventDefault(); const ok = pictureUrl(url); setWrong(!ok); if (ok) onChange({ kind: 'photo', url: ok }); }} className="flex items-start gap-2">
        <Field label="내 사진 주소" className="flex-1 min-w-0" error={wrong ? 'https://로 시작하는 사진 주소를 넣어 주세요.' : ''} hint="직접 넣은 사진은 이 기기에서만 보여요. 공유 페이지에는 나라 사진이 나와요.">
          {props => <input {...props} type="url" inputMode="url" value={url} onChange={e => { setUrl(e.target.value); setWrong(false); }} placeholder="https://" className={inputCls} />}
        </Field>
        <button type="submit" data-u="theme_set" data-v="photo" disabled={!url.trim()} className={`${plainBtn} mt-5 shrink-0`}>적용</button>
      </form>
      {theme && <button type="button" data-u="theme_set" data-v="reset" onClick={() => onChange(undefined)} className={plainBtn}>기본 배경으로</button>}
    </Panel>
  );
}
