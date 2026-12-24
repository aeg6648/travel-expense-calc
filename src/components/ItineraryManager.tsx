'use client';

import { Component, useEffect, useRef, useState } from 'react';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import EmptyState from '@/components/trip/EmptyState';
import OutsideLink from '@/components/trip/OutsideLink';
import PlanPicker from '@/components/trip/PlanPicker';
import { SnackProvider, useSnack } from '@/components/trip/Snack';
import TripDetail from '@/components/trip/TripDetail';
import TripForm, { type TripFields } from '@/components/trip/TripForm';
import TripList, { RestoreButton } from '@/components/trip/TripList';
import { dangerBtn, linkBtn, Notice, Panel, plainBtn, primaryBtn } from '@/components/trip/ui';
import { useAuth, type GoogleUser } from '@/context/AuthContext';
import { useInAppName } from '@/lib/in-app';
import { viewOf } from '@/lib/trips/address';
import { applyRestore, backupText, planRestore, readBackup, type BackupProblem, type RestorePlan } from '@/lib/trips/backup';
import { newId } from '@/lib/trips/clean';
import { localToday } from '@/lib/trips/dates';
import { download } from '@/lib/trips/download';
import { locatePlan } from '@/lib/trips/locate';
import type { Rates } from '@/lib/trips/money';
import { adoptGuestTrips, editTrips, forgetUnreadable, GUEST, mergeTrips, readTrips, returnToGuest, unreadableText, useTrips, type Move } from '@/lib/trips/store';
import type { Trip } from '@/lib/trips/types';
import { backToList, show, useHash } from '@/lib/trips/view';
import { track } from '@/lib/usage/client';
import { countBand } from '@/lib/usage/values';

// The trip planner on the home page. Trips stay in this browser
// (lib/trips/store.ts). Nobody has to sign in; an account only keeps the lists
// of several people on one device apart.

const saveBackup = (trips: Trip[]) => download(`트립비-백업-${localToday()}.json`, backupText(trips), 'application/json');

const BACKUP_PROBLEMS: Record<BackupProblem, string> = {
  'too-big': '파일이 너무 커요. 트립비에서 받은 백업 파일이 맞는지 확인해 주세요.',
  'not-backup': '트립비 백업 파일이 아니에요. ‘백업 받기’로 저장한 .json 파일을 골라 주세요.',
  empty: '파일 안에 읽을 수 있는 여행이 없어요.',
};

/** Where the trips are kept, and what signing in does and does not do. */
function Storage({ user, count }: { user: GoogleUser | null; count: number }) {
  const inApp = useInAppName();
  if (inApp) {
    return (
      <div className="space-y-2 rounded-2xl border border-amber-700/60 bg-amber-950/30 px-4 py-3 text-xs text-amber-100 leading-relaxed break-keep">
        <p>🔒 지금은 {inApp} 안에서 보고 있어요. 여기서 만든 여행은 이 앱 안에만 저장되고 크롬이나 사파리에서는 보이지 않아요.{' '}
          {count > 0 && '옮기려면 여행을 열어 ‘공유’에서 링크를 만들고, 그 링크를 다른 브라우저에서 열어 ‘내 일정에 담기’를 누르세요.'}
        </p>
        <p><OutsideLink className="inline-flex min-h-9 items-center font-semibold text-white underline underline-offset-2" /></p>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl border border-slate-700/60 bg-slate-800/40 px-4 py-3 text-xs text-slate-300 leading-relaxed">
      <p className="min-w-0 flex-1 basis-72 break-keep">
        {user
          ? <>🔒 {user.name}님의 목록이에요. 이 브라우저에만 저장되고, 로그아웃하면 이 화면에서 숨겨져요. 다른 기기로 옮길 때는 백업 파일을 쓰세요.</>
          : <>🔒 {count > 0 ? '여행은' : '만든 여행은'} 이 브라우저에만 저장돼요. 다른 기기에서는 보이지 않아요. 여럿이 쓰는 기기라면 구글 로그인으로 내 목록을 따로 둘 수 있어요.</>}
      </p>
      {!user && <GoogleSignInButton size="medium" text="signin_with" theme="filled_black" />}
    </div>
  );
}

function Planner({ rates }: { rates: Rates }) {
  const { user } = useAuth();
  const owner = user?.sub ?? GUEST;
  const { trips, problem, unreadable } = useTrips(owner);
  const view = viewOf(useHash());
  const snack = useSnack();
  const [picking, setPicking] = useState(false);
  const [forAI, setForAI] = useState(false);
  /** The trip whose AI panel opens by itself. */
  const [aiTrip, setAiTrip] = useState('');
  const [moved, setMoved] = useState<Move | null>(null);
  const [restoring, setRestoring] = useState<{ problem: BackupProblem } | { plan: RestorePlan; dropped: number } | null>(null);
  const [clearing, setClearing] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const trip = view.name === 'trip' ? trips.find(t => t.id === view.id) : undefined;

  // Trips made before signing in come along into the account's list.
  const sub = user?.sub;
  useEffect(() => {
    if (!sub) return;
    const move = adoptGuestTrips(sub);
    if (move.moved.length === 0) return;
    track('trip_moved', countBand(move.moved.length));
    setMoved(move);
    return () => setMoved(null);
  }, [sub]);

  // Signing out hides the account's trips, so the one that is open closes.
  const lastOwner = useRef(owner);
  useEffect(() => {
    const before = lastOwner.current;
    lastOwner.current = owner;
    if (before !== GUEST && before !== owner && viewOf(window.location.hash).name === 'trip') show({ name: 'list' }, true);
  }, [owner]);

  useEffect(() => {
    if (!problem) return;
    track('trip_unsaved', problem);
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [problem]);

  // A trip opens at its top, or at the AI panel for someone who asked for one.
  // The list keeps its place: going back in the browser puts the page where it was.
  const screen = view.name === 'trip' ? (trip ? view.id : 'list') : view.name;
  const lastScreen = useRef('list');
  useEffect(() => {
    if (screen === lastScreen.current) return;
    lastScreen.current = screen;
    if (screen !== 'list') (screen === aiTrip ? document.getElementById('trip-tools') : top.current)?.scrollIntoView({ block: 'start' });
  }, [screen, aiTrip]);

  const add = (added: Trip) => editTrips(owner, list => [added, ...list]);

  const startNew = (ai: boolean) => { setForAI(ai); setPicking(false); show({ name: 'new' }); };

  const create = (fields: TripFields) => {
    const id = newId();
    track('trip_save', fields.countryCode);
    add({ ...fields, id, activities: [], createdAt: new Date().toISOString() });
    if (forAI) setAiTrip(id);
    show({ name: 'trip', id }, true);
    if (!forAI) snack({ text: '여행을 만들었어요. 이제 활동을 채워 보세요.' });
  };

  const take = (plan: Trip) => {
    track('trip_take', 'plan');
    add(plan);
    void locatePlan(owner, plan);
    setPicking(false);
    show({ name: 'trip', id: plan.id });
    snack({ text: '일정을 가져왔어요. ‘정보 수정’에서 날짜를 정해 보세요.' });
  };

  const remove = (gone: Trip) => {
    const at = readTrips(owner).findIndex(t => t.id === gone.id);
    track('trip_delete');
    editTrips(owner, list => list.filter(t => t.id !== gone.id));
    backToList();
    snack({
      text: `여행을 지웠어요: ${gone.name}`,
      action: {
        label: '되돌리기',
        run: () => {
          track('trip_undo', 'trip');
          editTrips(owner, list => (list.some(t => t.id === gone.id) ? list : [...list.slice(0, at), gone, ...list.slice(at)]));
        },
      },
    });
  };

  const restore = (plan: RestorePlan, dropped: number, changed: 'both' | 'replace' | 'skip') => {
    const before = readTrips(owner);
    const count = plan.fresh.length + (changed === 'skip' ? 0 : plan.changed.length);
    setRestoring(null);
    if (count === 0) { snack({ text: '새로 가져올 여행이 없어요. 모두 이 기기에 있어요.' }); return; }
    track('trip_restore');
    editTrips(owner, list => applyRestore(list, plan, changed));
    // Taking it back touches only what came from the file.
    const old = new Map(before.map(t => [t.id, t]));
    const added = new Set(readTrips(owner).map(t => t.id).filter(id => !old.has(id)));
    const replaced = new Set(changed === 'replace' ? plan.changed.map(t => t.id) : []);
    snack({
      text: `여행 ${count}개를 가져왔어요${dropped > 0 ? ` (읽을 수 없는 ${dropped}개는 뺐어요)` : ''}`,
      action: {
        label: '되돌리기',
        run: () => {
          track('trip_undo', 'trip');
          editTrips(owner, list => list.filter(t => !added.has(t.id)).map(t => (replaced.has(t.id) ? old.get(t.id)! : t)));
        },
      },
    });
  };

  const openBackup = async (file: File) => {
    const answer = file.size > 10_000_000 ? { problem: 'too-big' as const } : readBackup(await file.text().catch(() => ''));
    if ('problem' in answer) { setRestoring(answer); return; }
    const plan = planRestore(readTrips(owner), answer.trips);
    if (plan.changed.length > 0) setRestoring({ plan, dropped: answer.dropped });
    else restore(plan, answer.dropped, 'skip');
  };

  const clearAll = () => {
    const gone = readTrips(owner);
    setClearing(false);
    editTrips(owner, () => []);
    forgetUnreadable(owner);
    snack({ text: '이 기기에서 여행을 모두 지웠어요', action: { label: '되돌리기', run: () => { track('trip_undo', 'trip'); editTrips(owner, list => mergeTrips(list, gone)); } } });
  };

  return (
    <div ref={top} className="scroll-mt-20 space-y-5">
      {problem && (
        <Notice tone="warn">
          <p>{problem === 'full'
            ? '브라우저 저장 공간이 가득 차서 방금 바꾼 내용을 저장하지 못했어요. 이 창을 닫으면 사라져요. 백업 파일을 받아 두고, 지난 여행을 지우면 다시 저장돼요.'
            : '이 브라우저가 저장을 막고 있어서 일정을 저장하지 못했어요 (시크릿 창이나 쿠키 차단). 이 창을 닫으면 사라지니 백업 파일을 받아 두세요.'}</p>
          <button type="button" data-u="trip_export" data-v="backup" onClick={() => saveBackup(trips)} className={primaryBtn}>💾 백업 파일 받기</button>
        </Notice>
      )}
      {moved && user && (
        <Notice onClose={() => setMoved(null)}>
          <p>로그인하기 전에 만든 여행 {moved.moved.length}개를 {user.name}님 목록으로 옮겼어요.</p>
          <button type="button" onClick={() => { track('trip_undo', 'move'); returnToGuest(user.sub, moved); setMoved(null); }} className={linkBtn}>되돌리기 (로그인 안 한 목록에 두기)</button>
        </Notice>
      )}
      {unreadable && (
        <Notice tone="warn">
          <p>저장된 일정 가운데 읽을 수 없는 것이 있어서 빼고 보여 드려요. 원본은 지우지 않고 따로 두었어요.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => download(`트립비-원본-${localToday()}.json`, unreadableText(owner) ?? '', 'application/json')} className={plainBtn}>원본 파일 받기</button>
            <button type="button" onClick={() => forgetUnreadable(owner)} className={plainBtn}>원본 지우고 안내 닫기</button>
          </div>
        </Notice>
      )}
      {restoring && 'problem' in restoring && <Notice tone="warn" onClose={() => setRestoring(null)}><p>{BACKUP_PROBLEMS[restoring.problem]}</p></Notice>}
      {restoring && 'plan' in restoring && (
        <Panel title={`이 기기에 있는 여행과 내용이 다른 여행이 ${restoring.plan.changed.length}개 있어요`} note={restoring.plan.changed.map(t => t.name).slice(0, 5).join(', ')} onClose={() => setRestoring(null)}>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => restore(restoring.plan, restoring.dropped, 'both')} className={primaryBtn}>둘 다 두기</button>
            <button type="button" onClick={() => restore(restoring.plan, restoring.dropped, 'replace')} className={plainBtn}>백업 파일 내용으로 바꾸기</button>
            <button type="button" onClick={() => restore(restoring.plan, restoring.dropped, 'skip')} className={plainBtn}>지금 내용 그대로 두기</button>
          </div>
        </Panel>
      )}

      {trip ? (
        <TripDetail key={trip.id} trip={trip} owner={owner} user={user} rates={rates} startWithAI={aiTrip === trip.id} onBack={backToList} onDelete={remove} />
      ) : view.name === 'new' ? (
        <TripForm key={`${forAI}|${JSON.stringify(view.idea)}`} forAI={forAI} idea={view.idea} rates={rates} onSave={create} onCancel={backToList} />
      ) : (
        <>
          {view.name === 'trip' && user !== undefined && <MissingTrip onClose={() => show({ name: 'list' }, true)} />}
          {picking && <PlanPicker taken={trips.map(t => t.from)} onTake={take} onClose={() => setPicking(false)} />}
          {trips.length === 0
            ? !picking && <EmptyState onNew={() => startNew(false)} onAI={() => startNew(true)} onPlans={() => setPicking(true)} />
            : <TripList trips={trips} rates={rates} onOpen={id => show({ name: 'trip', id })} onNew={() => startNew(false)} onPlans={() => setPicking(true)} onBackup={() => { track('trip_export', 'backup'); saveBackup(trips); }} onRestore={file => void openBackup(file)} onClear={() => setClearing(true)} />}
          {clearing && (
            <Panel title={`여행 ${trips.length}개를 이 기기에서 모두 지울까요?`} note="공유한 페이지는 지워지지 않고, 이 기기에서 더 멈출 수도 없어요. 필요하면 먼저 백업해 두세요." onClose={() => setClearing(false)} className="border-red-800/70 bg-red-950/30">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={clearAll} className={dangerBtn}>모두 지우기</button>
                <button type="button" onClick={() => setClearing(false)} className={plainBtn}>취소</button>
              </div>
            </Panel>
          )}
          <Storage user={user} count={trips.length} />
          {trips.length === 0 && <RestoreButton onFile={file => void openBackup(file)} className={linkBtn} />}
        </>
      )}
    </div>
  );
}

/** For an address of a trip that is not on this list (any more). */
function MissingTrip({ onClose }: { onClose: () => void }) {
  // Not while the page is still finding out who is signed in.
  const { loading } = useAuth();
  if (loading) return null;
  return <Notice tone="warn" onClose={onClose}><p>찾는 여행이 이 목록에 없어요. 지웠거나, 다른 기기나 다른 계정에서 만든 여행일 수 있어요.</p></Notice>;
}

/** Keeps the rest of the home page alive when the planner breaks. */
class PlannerBoundary extends Component<{ children: React.ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() { return { broken: true }; }

  componentDidCatch(error: Error) { console.error('[trips]', error); }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <Notice tone="warn">
        <p>일정 화면에 문제가 생겼어요. 저장된 일정은 그대로 있어요.</p>
        <button type="button" onClick={() => { window.history.replaceState(null, '', window.location.pathname + window.location.search); this.setState({ broken: false }); }} className={plainBtn}>목록부터 다시 열기</button>
      </Notice>
    );
  }
}

export default function ItineraryManager({ allRates }: { allRates?: Record<string, number> }) {
  return (
    <PlannerBoundary>
      <SnackProvider>
        <Planner rates={allRates} />
      </SnackProvider>
    </PlannerBoundary>
  );
}
