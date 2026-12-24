'use client';

import { useState } from 'react';
import PrintView from '@/components/trip/PrintView';
import { linkBtn, Panel } from '@/components/trip/ui';
import { useInAppName } from '@/lib/in-app';
import { backupText } from '@/lib/trips/backup';
import { localToday } from '@/lib/trips/dates';
import { copyText, download } from '@/lib/trips/download';
import { tripToIcs } from '@/lib/trips/ics';
import type { Rates } from '@/lib/trips/money';
import { fileName, tripToCsv, tripToText } from '@/lib/trips/sheet';
import type { Trip } from '@/lib/trips/types';
import { useSnack } from '@/components/trip/Snack';

export default function ExportMenu({ trip, rates, onEditDates, onClose }: { trip: Trip; rates: Rates; onEditDates: () => void; onClose: () => void }) {
  /** How often printing was asked for. Each time puts a new view on the page. */
  const [printed, setPrinted] = useState(0);
  const inApp = useInAppName();
  const snack = useSnack();
  const dated = trip.startDate !== '';

  const calendar = () => {
    const ics = tripToIcs(trip);
    if (ics) { download(fileName(trip.name, 'ics'), ics, 'text/calendar'); snack({ text: '캘린더 파일을 받았어요. 파일을 열면 캘린더에 들어가요.' }); }
  };
  const ways = [
    { u: 'ics', icon: '📅', title: '캘린더에 넣기 (.ics)', text: dated ? '구글·애플 캘린더에 활동이 시간대로 들어가요.' : '여행 날짜를 정하면 쓸 수 있어요.', off: !dated, run: calendar },
    { u: 'print', icon: '🖨️', title: '인쇄 / PDF 저장', text: 'A4에 맞춰 일정만 깔끔하게 나와요.', run: () => setPrinted(n => n + 1) },
    { u: 'csv', icon: '📊', title: '엑셀 파일 (.csv)', text: '활동과 비용이 표로 정리돼요.', run: () => { download(fileName(trip.name, 'csv'), tripToCsv(trip, rates), 'text/csv'); snack({ text: '엑셀 파일을 받았어요' }); } },
    { u: 'text', icon: '💬', title: '글로 복사', text: '카톡에 그대로 붙여 넣을 수 있어요.', run: async () => snack({ text: await copyText(tripToText(trip)) ? '일정을 복사했어요' : '이 브라우저에서는 복사할 수 없어요' }) },
    { u: 'backup', icon: '💾', title: '백업 파일 (.json)', text: '다른 기기로 옮길 때 쓰세요. 친구에게는 공유 링크가 편해요.', run: () => { download(fileName(`트립비 백업 ${trip.name} ${localToday()}`, 'json'), backupText([trip]), 'application/json'); snack({ text: '백업 파일을 받았어요' }); } },
  ];
  return (
    <Panel title="내보내기" onClose={onClose}>
      <ul className="grid gap-2 sm:grid-cols-2">
        {ways.map(w => (
          <li key={w.u}>
            <button type="button" data-u="trip_export" data-v={w.u} disabled={w.off} onClick={() => void w.run()} className="w-full h-full flex items-center gap-3 rounded-xl border border-slate-600 bg-slate-900/60 p-3 text-left hover:border-indigo-400 disabled:opacity-60 disabled:hover:border-slate-600">
              <span aria-hidden className="text-xl">{w.icon}</span>
              <span>
                <span className="block text-sm font-semibold text-white">{w.title}</span>
                <span className="block text-xs text-slate-300">{w.text}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!dated && <button type="button" onClick={onEditDates} className={linkBtn}>여행 날짜 정하기</button>}
      {inApp && <p className="text-xs text-amber-200 leading-relaxed break-keep">{inApp} 안에서는 파일 저장과 인쇄가 안 될 수 있어요. 그럴 때는 ‘공유’에서 링크를 만들어 크롬이나 사파리에서 열어 주세요.</p>}
      {printed > 0 && <PrintView key={printed} trip={trip} rates={rates} />}
    </Panel>
  );
}
