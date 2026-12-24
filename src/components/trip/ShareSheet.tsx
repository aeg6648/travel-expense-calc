'use client';

import { useEffect, useState } from 'react';
import { dangerBtn, Field, inputCls, linkBtn, Panel, plainBtn, primaryBtn } from '@/components/trip/ui';
import type { GoogleUser } from '@/context/AuthContext';
import { copyText } from '@/lib/trips/download';
import { ANONYMOUS_NAME, findOldShare, isShareBehind, mayHaveOldShare, saveShare, SHARE_PROBLEMS, stopShare, type ShareChoice, type ShareProblem } from '@/lib/trips/share';
import type { Trip, TripShare } from '@/lib/trips/types';
import { track, trackFailure } from '@/lib/usage/client';

const when = (iso: string) => (iso ? new Date(iso).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');

export default function ShareSheet({ trip, user, onShare, onClose }: {
  trip: Trip;
  user: GoogleUser | null;
  /** Remembers the shared page with the trip; undefined when there is none any more. */
  onShare: (share: TripShare | undefined) => void;
  onClose: () => void;
}) {
  const { share } = trip;
  const [name, setName] = useState(share?.anonymous ? '' : share?.name ?? '');
  const [showCosts, setShowCosts] = useState(!share?.hideCosts);
  const [showNotes, setShowNotes] = useState(!share?.hideNotes);
  const [busy, setBusy] = useState<'save' | 'stop' | 'look' | null>(null);
  const [problem, setProblem] = useState<ShareProblem | null>(null);
  const [said, setSaid] = useState('');
  const [settings, setSettings] = useState(false);
  const [stopping, setStopping] = useState(false);

  // The page of a trip shared before the browser remembered it.
  const look = user !== null && mayHaveOldShare(trip);
  useEffect(() => {
    if (!look) return;
    let open = true;
    findOldShare(trip).then(old => { if (open && old) { onShare(old); setName(old.name ?? ''); } });
    return () => { open = false; };
    // Once per opening of this box.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choice: ShareChoice = {
    ...(name.trim() ? { name: name.trim() } : { anonymous: true }),
    ...(showCosts ? {} : { hideCosts: true }),
    ...(showNotes ? {} : { hideNotes: true }),
  };
  // The Google picture goes along only with the Google name.
  const sharer = { sub: user?.sub, picture: user && name.trim() === user.name ? user.picture : undefined };

  const save = async () => {
    setBusy('save');
    setProblem(null);
    setSaid('');
    const answer = await saveShare(trip, choice, sharer);
    setBusy(null);
    if ('problem' in answer) {
      trackFailure('trip_share_fail');
      setProblem(answer.problem);
      // Without its page the trip starts over as a trip that is not shared.
      if (answer.problem === 'gone') onShare(undefined);
      return;
    }
    track(share ? 'trip_update' : 'trip_share', choice.anonymous ? 'anon' : 'named');
    setSettings(false);
    setSaid(share ? '공유 페이지를 지금 내용으로 바꿨어요.' : '링크를 만들었어요.');
    onShare(answer.share);
  };

  const stop = async () => {
    if (!share) return;
    setBusy('stop');
    setProblem(null);
    const answer = await stopShare(share, sharer);
    setBusy(null);
    setStopping(false);
    if ('problem' in answer) { setProblem(answer.problem); return; }
    track('trip_unshare');
    setSaid('공유를 멈췄어요. 이제 그 링크로는 일정이 보이지 않아요.');
    onShare(undefined);
  };

  const url = share ? `${window.location.origin}/trip/${share.id}` : '';
  const copy = async () => setSaid(await copyText(url) ? '링크를 복사했어요.' : '복사하지 못했어요. 주소를 길게 눌러 복사해 주세요.');
  const send = async () => {
    try { await navigator.share({ title: trip.name, url }); } catch { /* closed without sending */ }
  };

  const done = <p aria-live="polite" className="text-sm text-emerald-200 empty:hidden">{said}</p>;
  const form = (
    <form onSubmit={e => { e.preventDefault(); void save(); }} className="space-y-3">
      <Field label="보여 줄 이름 (선택)" hint={`비워 두면 ‘${ANONYMOUS_NAME}’로 보여요.`}>
        {props => <input {...props} value={name} maxLength={30} onChange={e => setName(e.target.value)} placeholder={ANONYMOUS_NAME} className={inputCls} />}
      </Field>
      {user?.name && name.trim() !== user.name && (
        <button type="button" onClick={() => setName(user.name)} className={linkBtn}>구글 이름과 사진으로 보이기: {user.name}</button>
      )}
      <div className="space-y-1">
        {([['비용 보이기', '', showCosts, setShowCosts], ['메모 보이기', '예약 번호나 연락처를 적었다면 꺼 주세요.', showNotes, setShowNotes]] as const).map(([label, hint, on, set]) => (
          <label key={label} className="flex items-start gap-2.5 py-1.5 text-sm text-slate-100 cursor-pointer">
            <input type="checkbox" checked={on} onChange={e => set(e.target.checked)} className="mt-0.5 w-5 h-5 shrink-0 accent-indigo-500" />
            <span>{label}{hint && <span className="block text-xs text-slate-300">{hint}</span>}</span>
          </label>
        ))}
      </div>
      <button type="submit" disabled={busy !== null} className={primaryBtn}>{busy === 'save' ? '저장하는 중…' : share ? '이대로 업데이트' : '공유 링크 만들기'}</button>
    </form>
  );

  return (
    <Panel title="일정 공유" note="링크를 아는 사람은 로그인 없이 볼 수 있어요. 전체 예산과 짐 목록은 보내지 않아요." onClose={onClose}>
      {share ? (
        <>
          <div className="space-y-2">
            <input readOnly aria-label="공유 링크" value={url} onFocus={e => e.currentTarget.select()} className={`${inputCls} text-indigo-200`} />
            <div className="flex flex-wrap gap-2">
              <button type="button" data-u="trip_link" data-v="copy" onClick={() => void copy()} className={primaryBtn}>링크 복사</button>
              {'share' in navigator && <button type="button" data-u="trip_link" data-v="send" onClick={() => void send()} className={plainBtn}>보내기</button>}
              <a data-u="trip_link" data-v="open" href={`/trip/${share.id}`} target="_blank" rel="noopener" className={plainBtn}>열어 보기 ↗</a>
            </div>
            {done}
          </div>
          {isShareBehind(trip) || share.mark === undefined ? (
            <div className="rounded-xl border border-amber-700/70 bg-amber-950/40 p-3 space-y-2">
              <p className="text-sm text-amber-100 break-keep">{share.mark === undefined ? '전에 공유한 일정이에요. 그 뒤에 바뀐 내용은 업데이트해야 보여요.' : '공유한 뒤에 바뀐 내용이 있어요. 받은 사람에게는 아직 예전 일정이 보여요.'}</p>
              <button type="button" disabled={busy !== null} onClick={() => void save()} className={primaryBtn}>{busy === 'save' ? '저장하는 중…' : '내용 업데이트'}</button>
            </div>
          ) : (
            <p className="text-xs text-slate-300 break-keep">공유 페이지가 지금 일정과 같아요.{share.updatedAt ? ` ${when(share.updatedAt)}에 바꿨어요.` : ''}</p>
          )}
          {settings && form}
          {stopping ? (
            <div className="rounded-xl border border-red-800/70 bg-red-950/30 p-3 space-y-2">
              <p className="text-sm text-slate-100 break-keep">공유 페이지를 지울까요? 보낸 링크는 더 열리지 않고, 다시 공유하면 새 링크가 생겨요. 내 일정은 그대로 남아요.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy !== null} onClick={() => void stop()} className={dangerBtn}>{busy === 'stop' ? '지우는 중…' : '공유 중지'}</button>
                <button type="button" onClick={() => setStopping(false)} className={plainBtn}>취소</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-x-4">
              <button type="button" aria-expanded={settings} onClick={() => setSettings(v => !v)} className={linkBtn}>이름·비용·메모 설정</button>
              <button type="button" onClick={() => setStopping(true)} className="py-1.5 text-xs text-red-300 underline underline-offset-2 hover:text-red-200">공유 중지</button>
            </div>
          )}
        </>
      ) : <>{done}{form}</>}
      {problem && <p role="alert" className="text-sm text-amber-200 break-keep">{SHARE_PROBLEMS[problem]}</p>}
    </Panel>
  );
}
