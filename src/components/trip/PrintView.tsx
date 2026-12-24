'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { TYPE_LABELS } from '@/components/trip/ActivityForm';
import { getCountryByCode } from '@/lib/travel-data';
import { dateLabel, dateOfDay, lengthLabel, rangeLabel, tripDayCount } from '@/lib/trips/dates';
import { money, sumIn, type Rates } from '@/lib/trips/money';
import { activitiesOn, timeLabel } from '@/lib/trips/order';
import type { Trip } from '@/lib/trips/types';

// Only this part goes on paper: everything else on the page is hidden.
const CSS = `
.trip-print { display: none; }
@media print {
  @page { size: A4; margin: 14mm; }
  html, body { background: #fff !important; }
  body > *:not(.trip-print) { display: none !important; }
  .trip-print { display: block; color: #111; font-size: 10.5pt; line-height: 1.45; }
  .trip-print h1 { font-size: 18pt; font-weight: 700; margin: 0 0 2pt; }
  .trip-print h2 { font-size: 12pt; font-weight: 700; margin: 12pt 0 3pt; padding-bottom: 2pt; border-bottom: 1pt solid #444; break-after: avoid; }
  .trip-print p { margin: 0 0 2pt; }
  .trip-print table { width: 100%; border-collapse: collapse; }
  .trip-print tr { break-inside: avoid; }
  .trip-print td { padding: 3pt 6pt 3pt 0; vertical-align: top; border-bottom: 0.5pt solid #ccc; overflow-wrap: anywhere; }
  .trip-print .time { width: 13mm; white-space: nowrap; }
  .trip-print .cost { width: 26mm; text-align: right; padding-right: 0; white-space: nowrap; }
  .trip-print .note { color: #444; font-size: 9pt; white-space: pre-wrap; }
  .trip-print .packing { columns: 3; list-style: none; padding: 0; margin: 0; }
}`;

/**
 * Puts the trip on paper, or into a PDF, through the browser's print window.
 * It stays on the page afterwards, unseen: Android draws the paper again when
 * another paper size is chosen, after it said that printing was over.
 */
export default function PrintView({ trip, rates }: { trip: Trip; rates: Rates }) {
  useEffect(() => {
    // Browsers suggest the page title as the name of the PDF.
    const title = document.title;
    document.title = trip.name;
    const back = () => { document.title = title; };
    window.addEventListener('afterprint', back);
    const timer = setTimeout(() => window.print(), 50);
    return () => { clearTimeout(timer); window.removeEventListener('afterprint', back); back(); };
    // Runs once: it was put on the page to be printed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const days = [...new Set(trip.activities.map(a => a.day))].sort((a, b) => a - b);
  const { total } = sumIn(trip.activities, trip.currency, rates);
  const where = [getCountryByCode(trip.countryCode)?.nameKR, trip.cities?.join('·')].filter(Boolean).join(' ');
  return createPortal(
    <div className="trip-print">
      <style>{CSS}</style>
      <h1>{trip.name}</h1>
      <p>{[where, rangeLabel(trip), lengthLabel(tripDayCount(trip))].filter(Boolean).join(' · ')}</p>
      {(total > 0 || trip.budget > 0) && <p>{[total > 0 && `적어 둔 비용 ${money(total, trip.currency)}`, trip.budget > 0 && `예산 ${money(trip.budget, trip.currency)}`].filter(Boolean).join(' / ')}</p>}
      {trip.notes && <p className="note">{trip.notes}</p>}
      {days.map(day => {
        const date = dateLabel(dateOfDay(trip, day));
        return (
          <section key={day}>
            <h2>Day {day}{date ? ` · ${date}` : ''}</h2>
            <table>
              <tbody>
                {activitiesOn(trip.activities, day).map(a => (
                  <tr key={a.id}>
                    <td className="time">{timeLabel(a)}</td>
                    <td>
                      <b>{a.title}</b>{a.type !== 'activity' && ` (${TYPE_LABELS[a.type]})`}
                      {[a.location !== a.title && a.location, a.transportMode, a.menuItems?.join(', ')].filter(Boolean).map((line, i) => <div key={i} className="note">{line}</div>)}
                      {a.notes && <div className="note">{a.notes}</div>}
                    </td>
                    <td className="cost">{a.cost > 0 ? money(a.cost, a.currency) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}
      {trip.packingList && trip.packingList.length > 0 && (
        <section>
          <h2>짐</h2>
          <ul className="packing">{trip.packingList.map(i => <li key={i.id}>{i.checked ? '☑' : '☐'} {i.label}</li>)}</ul>
        </section>
      )}
      <p className="note" style={{ marginTop: '10pt' }}>트립비 www.tripbudget.my</p>
    </div>,
    document.body,
  );
}
