'use client';

import { useRef, useState } from 'react';
import { chipCls, CloseButton, dangerBtn, Field, Group, inputCls, plainBtn, primaryBtn } from '@/components/trip/ui';
import { COUNTRIES, getCountryByCode } from '@/lib/travel-data';
import { cityChoices } from '@/lib/trips/cities';
import { addDays, dayNumber, lengthLabel, rangeLabel, tripDayCount } from '@/lib/trips/dates';
import { amountText, budgetChips, chipLabel, convert, currencyChoices, currencyOf, currencyOption, inputScale, money, parseAmount, type Rates } from '@/lib/trips/money';
import { beyond } from '@/lib/trips/order';
import { MAX_DAYS, type Trip } from '@/lib/trips/types';
import type { Idea } from '@/lib/trips/address';

export type TripFields = Pick<Trip, 'name' | 'countryCode' | 'cities' | 'startDate' | 'endDate' | 'nights' | 'budget' | 'currency' | 'notes'>;

/** What happens to activities after the last day of a trip that got shorter. */
export type Overflow = 'move' | 'delete';

const REGIONS = [...new Set(COUNTRIES.map(c => c.region))];
const NIGHTS = [0, 1, 2, 3, 4, 5, 6, 7, 9, 13];

export default function TripForm({ trip, idea, forAI = false, rates, onSave, onCancel }: {
  /** Absent for a new trip. */
  trip?: Trip;
  /** What a new trip starts with. */
  idea?: Idea;
  forAI?: boolean;
  rates: Rates;
  onSave: (fields: TripFields, overflow: Overflow | null) => void;
  onCancel: () => void;
}) {
  const wanted = idea?.country && getCountryByCode(idea.country) ? idea : undefined;
  const length0 = trip ? tripDayCount(trip) - 1 : Math.min(MAX_DAYS - 1, wanted?.nights ?? 3);
  const [country, setCountry] = useState(trip?.countryCode ?? wanted?.country ?? '');
  const [cities, setCities] = useState<string[]>(trip?.cities ?? (wanted?.city && cityChoices(country).includes(wanted.city) ? [wanted.city] : []));
  const [name, setName] = useState(trip?.name ?? '');
  const [dated, setDated] = useState(trip ? trip.startDate !== '' : Boolean(wanted?.start) || wanted?.nights === undefined);
  const [start, setStart] = useState(trip?.startDate ?? wanted?.start ?? '');
  const [end, setEnd] = useState(trip?.endDate ?? (wanted?.start ? addDays(wanted.start, length0) : ''));
  const [nights, setNights] = useState(length0);
  const [currency, setCurrency] = useState(trip?.currency ?? (wanted?.budget ? 'KRW' : ''));
  const [budget, setBudget] = useState(trip ? amountText(trip.budget, trip.currency) : amountText(wanted?.budget ?? 0, 'KRW'));
  const [notes, setNotes] = useState(trip?.notes ?? '');
  const [errors, setErrors] = useState<{ country?: string; start?: string; end?: string }>({});
  const [falling, setFalling] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const sent = useRef(false);

  const cur = currency || currencyOf(country);
  const dates = dated ? { startDate: start, endDate: end } : { startDate: '', endDate: '', nights };
  const known = !dated || (dayNumber(start) !== null && dayNumber(end) !== null);
  const length = known ? lengthLabel(tripDayCount(dates)) : '';
  const place = cities[0] ?? getCountryByCode(country)?.nameKR ?? '';
  const suggestion = [place, length || '여행'].filter(Boolean).join(' ');

  const amount = parseAmount(budget, cur);
  const other = cur === 'KRW' ? currencyOf(country) : 'KRW';
  const worth = amount > 0 && other !== cur ? convert(amount, cur, other, rates) : null;

  const pickStart = (date: string) => {
    setStart(date);
    setErrors(e => ({ ...e, start: undefined }));
    // The trip keeps its length when it moves.
    if (dayNumber(date) !== null) setEnd(addDays(date, known && dated ? tripDayCount(dates) - 1 : nights));
  };

  const pickEnd = (date: string) => {
    setEnd(date);
    setErrors(e => ({ ...e, end: undefined }));
    const [a, b] = [dayNumber(start), dayNumber(date)];
    if (a !== null && b !== null && b >= a) setNights(Math.min(MAX_DAYS - 1, b - a));
  };

  const save = (overflow: Overflow | null) => {
    const [a, b] = [dayNumber(start), dayNumber(end)];
    const found: typeof errors = {};
    if (!country) found.country = '어느 나라로 가는지 골라 주세요.';
    if (dated && a === null) found.start = '출발일을 골라 주세요. 아직이면 위에서 ‘아직 안 정했어요’를 눌러 주세요.';
    if (dated && a !== null && b === null) found.end = '돌아오는 날을 골라 주세요.';
    if (dated && a !== null && b !== null && b < a) found.end = '돌아오는 날이 출발일보다 빨라요.';
    if (dated && a !== null && b !== null && b - a + 1 > MAX_DAYS) found.end = `여행 하나는 ${MAX_DAYS}일까지 만들 수 있어요.`;
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const first = found.country ? 'country' : found.start ? 'start' : 'end';
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    const left = trip ? beyond(trip.activities, tripDayCount(dates)).length : 0;
    if (left > 0 && overflow === null) { setFalling(left); return; }
    // A second tap while the form is closing must not save twice.
    if (sent.current) return;
    sent.current = true;
    onSave({
      name: name.trim() || suggestion,
      countryCode: country,
      cities: cities.length > 0 ? cities : undefined,
      startDate: dates.startDate,
      endDate: dates.endDate,
      nights: dated ? undefined : nights,
      budget: amount,
      currency: cur,
      notes: notes.trim(),
    }, left > 0 ? overflow : null);
  };

  const title = trip ? '여행 정보 수정' : forAI ? '어디로 며칠 가세요?' : '새 여행 만들기';
  const lastDay = known ? tripDayCount(dates) : 1;

  return (
    <form ref={form} noValidate aria-label={title} onSubmit={e => { e.preventDefault(); save(null); }} className="rounded-2xl border border-slate-600 bg-slate-800/80 p-4 sm:p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">{title}</h2>
          {!trip && <p className="mt-0.5 text-xs text-slate-300">{forAI ? '나라와 날짜를 알면 AI가 하루하루 코스를 짜요.' : '나라와 날짜만 있으면 돼요. 나머지는 나중에 채워도 괜찮아요.'}</p>}
        </div>
        <CloseButton onClick={onCancel} />
      </div>

      <Field label="여행할 나라" error={errors.country}>
        {props => (
          <select {...props} name="country" value={country} className={inputCls}
            onChange={e => { setCountry(e.target.value); setCities([]); setErrors(x => ({ ...x, country: undefined })); if (!budget) setCurrency(''); }}>
            <option value="">나라를 골라 주세요</option>
            {REGIONS.map(region => (
              <optgroup key={region} label={region}>
                {COUNTRIES.filter(c => c.region === region).map(c => <option key={c.code} value={c.code}>{c.flag} {c.nameKR}</option>)}
              </optgroup>
            ))}
          </select>
        )}
      </Field>

      {country && cityChoices(country).length > 0 && (
        <Group label="들를 도시 (여러 곳 골라도 돼요)">
          <div className="flex flex-wrap gap-1.5">
            {[...new Set([...cityChoices(country), ...cities])].map(c => {
              const on = cities.includes(c);
              return <button key={c} type="button" aria-pressed={on} onClick={() => setCities(on ? cities.filter(x => x !== c) : [...cities, c])} className={chipCls(on)}>{c}</button>;
            })}
          </div>
        </Group>
      )}

      <Group label="날짜">
        <div className="flex flex-wrap gap-1.5">
          <button type="button" aria-pressed={dated} onClick={() => setDated(true)} className={chipCls(dated)}>정했어요</button>
          <button type="button" aria-pressed={!dated} onClick={() => setDated(false)} className={chipCls(!dated)}>아직 안 정했어요</button>
        </div>
      </Group>
      {dated ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="출발하는 날" error={errors.start}>
            {props => <input {...props} name="start" type="date" value={start} onChange={e => pickStart(e.target.value)} className={inputCls} />}
          </Field>
          <Field label="돌아오는 날" error={errors.end} hint={length ? `${length} · ${rangeLabel(dates)}` : undefined}>
            {props => <input {...props} name="end" type="date" value={end} min={start || undefined} onChange={e => pickEnd(e.target.value)} className={inputCls} />}
          </Field>
        </div>
      ) : (
        <Group label="며칠 가세요?">
          <div className="flex flex-wrap gap-1.5">
            {[...new Set([...NIGHTS, nights])].sort((a, b) => a - b).map(n => (
              <button key={n} type="button" aria-pressed={n === nights} onClick={() => setNights(n)} className={chipCls(n === nights)}>{lengthLabel(n + 1)}</button>
            ))}
          </div>
        </Group>
      )}

      <Field label="여행 이름" hint={trip ? undefined : '비워 두면 자동으로 지어 드려요.'}>
        {props => <input {...props} value={name} maxLength={100} onChange={e => setName(e.target.value)} placeholder={trip ? suggestion : suggestion || '예: 도쿄 벚꽃 여행'} className={inputCls} />}
      </Field>

      {!forAI && (
        <>
          <div>
            <div className="grid grid-cols-1 min-[22rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-3">
              <Field label={`전체 예산${inputScale(cur) > 1 ? ' (만원)' : ''}`}>
                {props => <input {...props} inputMode="decimal" value={budget} onChange={e => setBudget(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="안 정했으면 비워 두세요" className={inputCls} />}
              </Field>
              <Field label="통화">
                {props => (
                  <select {...props} value={cur} onChange={e => setCurrency(e.target.value)} className={inputCls}>
                    {currencyChoices([cur]).map(c => <option key={c} value={c}>{currencyOption(c)}</option>)}
                  </select>
                )}
              </Field>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {budgetChips(cur).map(n => {
                const on = amount > 0 && amount === n * inputScale(cur);
                return <button key={n} type="button" aria-pressed={on} onClick={() => setBudget(String(n))} className={chipCls(on)}>{chipLabel(n, cur)}</button>;
              })}
            </div>
            {amount > 0 && <p className="mt-1.5 text-xs text-slate-300">{money(amount, cur)}{worth !== null ? ` · 환율로 계산하면 약 ${money(worth, other)}` : ''}</p>}
          </div>
          <Field label="메모">
            {props => <textarea {...props} value={notes} maxLength={5000} rows={3} onChange={e => setNotes(e.target.value)} placeholder="항공편, 숙소, 약속처럼 적어 두고 싶은 것" className={`${inputCls} resize-y`} />}
          </Field>
        </>
      )}

      {falling > 0 ? (
        <div role="alert" className="rounded-xl border border-amber-700/70 bg-amber-950/40 p-3 space-y-3">
          <p className="text-sm text-amber-100 break-keep">여행이 {lastDay}일로 짧아져서 활동 {falling}개가 들어갈 날이 없어져요. 어떻게 할까요?</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => save('move')} className={primaryBtn}>마지막 날(Day {lastDay})로 옮기기</button>
            <button type="button" onClick={() => save('delete')} className={dangerBtn}>{falling}개 지우기</button>
            <button type="button" onClick={() => setFalling(0)} className={plainBtn}>날짜 다시 고르기</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={`${primaryBtn} flex-1 sm:flex-none sm:px-6`}>{trip ? '저장' : forAI ? 'AI에게 코스 받기' : '여행 만들기'}</button>
          <button type="button" onClick={onCancel} className={plainBtn}>취소</button>
        </div>
      )}
    </form>
  );
}
