'use client';

import { useRef, useState } from 'react';
import PlaceField, { type Position } from '@/components/trip/PlaceField';
import { chipCls, CloseButton, Field, Group, inputCls, plainBtn, primaryBtn } from '@/components/trip/ui';
import { dateOfDay, shortDate, tripDayCount } from '@/lib/trips/dates';
import { webLink } from '@/lib/trips/clean';
import { amountText, chipLabel, convert, costChips, currencyChoices, currencyOption, inputScale, money, parseAmount, type Rates } from '@/lib/trips/money';
import { PART_LABELS } from '@/lib/trips/order';
import { pointOf } from '@/lib/trips/route';
import { ACTIVITY_TYPES, DAY_PARTS, type Activity, type ActivityType, type DayPart, type NewActivity, type Trip } from '@/lib/trips/types';

export const TYPE_ICONS: Record<ActivityType, string> = { flight: '✈️', accommodation: '🏨', food: '🍽️', activity: '🎯', transport: '🚌', other: '📌' };
export const TYPE_LABELS: Record<ActivityType, string> = { flight: '항공', accommodation: '숙소', food: '식사', activity: '볼거리', transport: '이동', other: '기타' };

const MODES = ['지하철', '버스', '택시', '도보', '기차', '비행기', '페리', '렌터카', '트램', '오토바이'];
const EXAMPLES: Record<ActivityType, string> = {
  activity: '예: 오사카성 천수각', food: '예: 점심 라멘', accommodation: '예: 난바 호텔 체크인',
  transport: '예: 공항에서 시내로', flight: '예: 인천에서 간사이로', other: '예: 유심 받기',
};

/** Adds a protocol when someone types "www.example.com". */
const linkOf = (s: string) => webLink(s) ?? (/^[^\s:/]+\.[^\s]{2,}$/.test(s) ? webLink(`https://${s}`) : undefined);

export default function ActivityForm({ trip, day, editing, rates, onSave, onCancel }: {
  trip: Trip;
  day: number;
  editing?: Activity;
  rates: Rates;
  /** `more` keeps the form open for the next one. */
  onSave: (a: NewActivity | Activity, more: boolean) => void;
  onCancel: () => void;
}) {
  const [type, setType] = useState<ActivityType>(editing?.type ?? 'activity');
  const [title, setTitle] = useState(editing?.title ?? '');
  const [onDay, setOnDay] = useState(editing?.day ?? day);
  const [time, setTime] = useState(editing?.time ?? '');
  const [part, setPart] = useState<DayPart | undefined>(editing?.part);
  const [location, setLocation] = useState(editing?.location ?? '');
  const [position, setPosition] = useState<Position | null>(() => {
    const p = editing && pointOf(editing);
    return p ? { ...p, placeId: editing.locationPlaceId } : null;
  });
  const [currency, setCurrency] = useState(editing?.currency ?? trip.currency);
  const [cost, setCost] = useState(editing ? amountText(editing.cost, editing.currency) : '');
  const [mode, setMode] = useState(editing?.transportMode ?? '');
  const [menu, setMenu] = useState(editing?.menuItems?.join(', ') ?? '');
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [link, setLink] = useState(editing?.link ?? '');
  const [errors, setErrors] = useState<{ title?: string; link?: string }>({});
  const [round, setRound] = useState(0);
  const titleInput = useRef<HTMLInputElement>(null);

  const days = Math.max(tripDayCount(trip), onDay);
  const amount = parseAmount(cost, currency);
  const other = currency === 'KRW' ? trip.currency : 'KRW';
  const worth = amount > 0 && other !== currency ? convert(amount, currency, other, rates) : null;
  const moving = type === 'transport' || type === 'flight';

  const save = (more: boolean) => {
    const name = title.trim() || location.trim();
    const address = link.trim() ? linkOf(link.trim()) : undefined;
    const found: typeof errors = {};
    if (!name) found.title = '무엇을 할지 적어 주세요.';
    if (link.trim() && !address) found.link = 'https://로 시작하는 주소를 넣어 주세요.';
    setErrors(found);
    if (found.title) { titleInput.current?.focus(); return; }
    if (found.link) return;

    const samePlace = editing !== undefined && editing.location === location.trim();
    const menuItems = menu.split(',').map(m => m.trim()).filter(Boolean);
    onSave({
      ...(editing ? { id: editing.id, order: editing.order } : {}),
      day: onDay,
      time,
      ...(part && !time ? { part } : {}),
      title: name,
      location: location.trim(),
      cost: amount,
      currency,
      type,
      notes: notes.trim(),
      ...(address ? { link: address } : {}),
      ...(position ? { lat: position.lat, lng: position.lng, ...(position.placeId ? { locationPlaceId: position.placeId } : {}) } : {}),
      // What is known about the old place says nothing about a new one.
      ...(samePlace ? { city: editing.city, rating: editing.rating, unverified: position ? undefined : editing.unverified } : {}),
      ...(moving && mode.trim() ? { transportMode: mode.trim() } : {}),
      ...(menuItems.length > 0 ? { menuItems } : {}),
    }, more);
    if (more) {
      setTitle(''); setLocation(''); setPosition(null); setCost(''); setMode(''); setMenu(''); setNotes(''); setLink(''); setTime(''); setPart(undefined); setRound(r => r + 1);
      titleInput.current?.focus();
    }
  };

  return (
    <form noValidate aria-label={editing ? '활동 수정' : '활동 추가'} onSubmit={e => { e.preventDefault(); save(false); }}
      className="rounded-2xl border border-indigo-500/50 bg-slate-900 p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <h4 className="text-sm font-bold text-white">{editing ? '활동 수정' : `Day ${onDay}에 활동 추가`}</h4>
        <CloseButton onClick={onCancel} />
      </div>

      <Group label="종류">
        <div className="flex flex-wrap gap-1.5">
          {ACTIVITY_TYPES.map(t => <button key={t} type="button" aria-pressed={t === type} onClick={() => setType(t)} className={chipCls(t === type)}>{TYPE_ICONS[t]} {TYPE_LABELS[t]}</button>)}
        </div>
      </Group>

      <Field label="무엇을 하나요?" error={errors.title}>
        {props => <input {...props} ref={titleInput} autoFocus value={title} maxLength={120} onChange={e => { setTitle(e.target.value); setErrors(x => ({ ...x, title: undefined })); }} placeholder={EXAMPLES[type]} className={inputCls} />}
      </Field>

      <div className="grid grid-cols-1 min-[24rem]:grid-cols-2 gap-3">
        <Field label="날짜">
          {props => (
            <select {...props} value={onDay} onChange={e => setOnDay(Number(e.target.value))} className={`${inputCls} px-2!`}>
              {Array.from({ length: days }, (_, i) => i + 1).map(d => (
                <option key={d} value={d}>Day {d}{trip.startDate ? ` · ${shortDate(dateOfDay(trip, d))}` : ''}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="시간">
          {props => <input {...props} type="time" value={time} onChange={e => { setTime(e.target.value); if (e.target.value) setPart(undefined); }} className={inputCls} />}
        </Field>
      </div>
      <Group label="시간을 모르면 때만 골라도 돼요">
        <div className="flex flex-wrap gap-1.5">
          {DAY_PARTS.map(p => {
            const on = !time && part === p;
            return <button key={p} type="button" aria-pressed={on} onClick={() => { setPart(on ? undefined : p); setTime(''); }} className={chipCls(on)}>{PART_LABELS[p]}</button>;
          })}
        </div>
      </Group>

      {moving && (
        <Group label="무엇을 타나요?">
          <div className="flex flex-wrap gap-1.5">
            {MODES.map(m => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(mode === m ? '' : m)} className={chipCls(mode === m)}>{m}</button>)}
          </div>
          <input aria-label="노선이나 편명" value={mode} maxLength={200} onChange={e => setMode(e.target.value)} placeholder="노선·편명 (예: 난카이 라피트, KE723)" className={`${inputCls} mt-2`} />
        </Group>
      )}

      <PlaceField key={round} label={moving ? '타는 곳' : '장소'} trip={trip} city={editing?.city} value={location} title={title} position={position}
        onText={text => { setLocation(text); setPosition(null); }}
        onClear={() => setPosition(null)}
        onFound={(place, picked) => {
          setLocation(l => (picked ? place.name : l.trim() || title.trim()));
          if (picked) {
            setTitle(t => t.trim() || place.name);
            // A hotel is a place to stay, unless another kind was chosen already.
            if (!editing && place.type && type === 'activity') setType(place.type);
          }
          setPosition({ lat: place.lat, lng: place.lng, placeId: place.placeId, found: place });
        }} />

      <div>
        <div className="grid grid-cols-1 min-[22rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-3">
          <Field label={`비용${inputScale(currency) > 1 ? ' (만원)' : ''}`}>
            {props => <input {...props} inputMode="decimal" value={cost} onChange={e => setCost(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="0" className={inputCls} />}
          </Field>
          <Field label="통화">
            {props => (
              <select {...props} value={currency} onChange={e => setCurrency(e.target.value)} className={inputCls}>
                {currencyChoices([trip.currency, currency]).map(c => <option key={c} value={c}>{currencyOption(c)}</option>)}
              </select>
            )}
          </Field>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {costChips(currency).map(n => {
            const on = amount > 0 && amount === n * inputScale(currency);
            return <button key={n} type="button" aria-pressed={on} onClick={() => setCost(String(n))} className={chipCls(on)}>{chipLabel(n, currency)}</button>;
          })}
        </div>
        {amount > 0 && <p className="mt-1.5 text-xs text-slate-300">{money(amount, currency)}{worth !== null ? ` · 환율로 계산하면 약 ${money(worth, other)}` : ''}</p>}
      </div>

      {(type === 'food' || menu) && (
        <Field label="먹을 것 (쉼표로 나눠 주세요)">
          {props => <input {...props} value={menu} maxLength={500} onChange={e => setMenu(e.target.value)} placeholder="예: 타코야키, 오코노미야키" className={inputCls} />}
        </Field>
      )}

      <Field label="메모">
        {props => <textarea {...props} value={notes} maxLength={2000} rows={2} onChange={e => setNotes(e.target.value)} placeholder="예약 시간, 준비물" className={`${inputCls} resize-y`} />}
      </Field>
      <Field label="관련 페이지 주소" error={errors.link}>
        {props => <input {...props} type="url" inputMode="url" value={link} maxLength={1000} onChange={e => { setLink(e.target.value); setErrors(x => ({ ...x, link: undefined })); }} placeholder="https://" className={inputCls} />}
      </Field>

      <div className="flex flex-wrap gap-2">
        <button type="submit" className={`${primaryBtn} flex-1 sm:flex-none sm:px-6`}>{editing ? '저장' : '추가'}</button>
        {!editing && <button type="button" onClick={() => save(true)} className={plainBtn}>추가하고 하나 더</button>}
        <button type="button" onClick={onCancel} className={plainBtn}>취소</button>
      </div>
    </form>
  );
}
