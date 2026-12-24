'use client';

import { useEffect, useState } from 'react';
import type { Feature, Report, Row } from '@/lib/usage/report';

const PERIODS = [
  { days: 1, label: '오늘' },
  { days: 7, label: '7일' },
  { days: 30, label: '30일' },
  { days: 90, label: '90일' },
];

const num = (n: number) => n.toLocaleString('ko-KR');
const percent = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '');
const length = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m === 0 ? `${s}초` : s === 0 ? `${m}분` : `${m}분 ${s}초`;
};
const shortDay = (day: string) => `${Number(day.slice(5, 7))}/${Number(day.slice(8))}`;
const moment = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  });
const megabytes = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)}MB`;

export default function UsageDashboard() {
  const [days, setDays] = useState(7);
  const [koreaOnly, setKoreaOnly] = useState(false);
  const [withOwner, setWithOwner] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const query = `days=${days}${koreaOnly ? '&korea=1' : ''}${withOwner ? '&owner=1' : ''}`;

  useEffect(() => {
    const request = new AbortController();
    setLoading(true);
    setFailed(false);
    fetch(`/api/usage/report?${query}`, { signal: request.signal })
      .then(res => {
        if (res.status === 401) window.location.reload(); // signed out elsewhere: show the sign-in form
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<Report>;
      })
      .then(data => { setReport(data); setLoading(false); })
      .catch(() => {
        if (request.signal.aborted) return;
        setFailed(true);
        setLoading(false);
      });
    return () => request.abort();
  }, [query, refresh]);

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">트립비 이용 기록</h1>
          <div className="flex gap-4 text-sm text-slate-400">
            <button type="button" onClick={() => setRefresh(r => r + 1)} className="py-2 hover:text-white">새로고침</button>
            <a href={`/api/usage/report?${query}&format=csv`} className="py-2 hover:text-white">엑셀(CSV)로 받기</a>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <div role="group" aria-label="기간" className="flex rounded-xl border border-slate-700 p-1">
            {PERIODS.map(p => (
              <button
                key={p.days}
                type="button"
                aria-pressed={days === p.days}
                onClick={() => setDays(p.days)}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${days === p.days ? 'bg-slate-100 text-slate-900' : 'text-slate-400 hover:text-white'}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <Check label="한국에서 온 방문만" checked={koreaOnly} onChange={setKoreaOnly} />
          <Check label="내 방문도 포함" checked={withOwner} onChange={setWithOwner} />
        </div>
      </header>

      {failed && <p role="alert" className="text-rose-300">기록을 불러오지 못했어요. 새로고침을 눌러 주세요.</p>}
      {!report && loading && <p className="text-slate-400">불러오는 중이에요.</p>}
      {report && (
        <div aria-busy={loading} className={`space-y-12 ${loading ? 'opacity-50' : ''}`}>
          <Numbers report={report} />
        </div>
      )}

      <OtherDevice />
    </div>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 py-2 text-sm text-slate-300">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="h-4 w-4 accent-indigo-500" />
      {label}
    </label>
  );
}

function Numbers({ report }: { report: Report }) {
  const { totals, hidden } = report;
  if (totals.visits === 0) {
    return (
      <div className="space-y-4">
        <p className="rounded-2xl border border-slate-700 p-6 text-slate-300">
          이 기간에는 기록이 없어요. 방문자가 들어오면 1분 안에 여기에 나타나요.
        </p>
        <Outages services={report.services} />
        <AiCalls tools={report.tools} />
        <Footnotes report={report} />
      </div>
    );
  }
  return (
    <>
      <section className="space-y-6">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3">
          <Total label="방문" value={num(totals.visits)} note={`${num(totals.visits - totals.again)}은 첫 방문, ${num(totals.again)}은 다시 온 방문`} />
          <Total label="기능을 쓴 방문" value={num(totals.used)} note={`전체의 ${percent(totals.used, totals.visits)}`} />
          <Total label="예약 사이트로 간 방문" value={num(totals.booked)} note={`전체의 ${percent(totals.booked, totals.visits)}`} />
          <Total label="바로 나간 방문" value={num(totals.leftAtOnce)} note="10초 안에, 아무것도 누르지 않고" />
          <Total label="보통 머문 시간" value={length(totals.seconds)} note="방문을 시간순으로 세웠을 때 가운데 값" />
          <Total label="로그인한 방문" value={num(totals.signedIn)} note={`전체의 ${percent(totals.signedIn, totals.visits)}`} />
        </dl>
        {totals.visits < 100 && (
          <p className="text-sm text-amber-200">방문이 100번보다 적으면 비율이 크게 흔들려요. 비율보다 방문 수를 보세요.</p>
        )}
        {report.days.length > 1 && <Daily daily={report.daily} />}
      </section>

      <Section title="어떤 기능을 어떻게 쓰나" note="숫자는 그 기능을 쓴 방문 수예요. 누르면 무엇을 골랐는지 나와요.">
        <div className="divide-y divide-slate-800">
          {report.areas.map((area, i) => (
            <details key={area.id} open={i < 3} className="group py-4">
              <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <Bar label={area.label} visits={area.visits} whole={totals.visits} strong />
              </summary>
              <ul className="mt-4 space-y-4 border-l border-slate-700 pl-4">
                {area.features.map(f => <FeatureLine key={f.label} feature={f} />)}
              </ul>
            </details>
          ))}
        </div>
      </Section>

      <Section title="어디까지 가나" note="앞 단계를 모두 지난 방문만 다음 단계에서 세요.">
        <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
          {report.paths.filter(p => p.steps[0].visits > 0).map(p => (
            <div key={p.title} className="space-y-3">
              <h3 className="font-semibold">{p.title}</h3>
              {p.steps.map(s => <Bar key={s.label} label={s.label} visits={s.visits} whole={p.steps[0].visits} />)}
            </div>
          ))}
        </div>
      </Section>

      <Section title="막힌 곳" note="방문자에게 일어난 일이에요. 숫자는 그 일을 겪은 방문 수예요.">
        {report.trouble.length === 0
          ? <p className="text-slate-400">이 기간에 기록된 문제가 없어요.</p>
          : (
            <ul className="space-y-3 text-sm">
              {report.trouble.map(t => (
                <li key={t.label}>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-200">{t.label}</span>
                    <span className="shrink-0 tabular-nums">{num(t.visits)}</span>
                  </div>
                  <p className="mt-0.5 text-slate-400">
                    {t.kinds.length > 0 && `${list(t.kinds)} · `}{list(t.where)}
                  </p>
                </li>
              ))}
            </ul>
          )}
      </Section>

      <Outages services={report.services} />

      {report.unused.length > 0 && (
        <Section title="아무도 쓰지 않은 기능">
          <dl className="grid gap-x-10 gap-y-3 text-sm md:grid-cols-2">
            {report.unused.map(u => (
              <div key={u.area}>
                <dt className="font-medium text-slate-300">{u.area}</dt>
                <dd className="text-slate-400">{u.features.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      <Section title="어디서 들어오나">
        <Table
          head={['들어온 곳', '방문', '기능 사용', '예약 이동', '보통 머문 시간']}
          rows={report.sources.map(s => [s.label, num(s.visits), num(s.used), num(s.booked), length(s.seconds)])}
        />
        <div className="mt-8 grid gap-8 sm:grid-cols-3">
          <div><h3 className="mb-2 font-semibold">기기</h3><Rows rows={report.devices} /></div>
          <div><h3 className="mb-2 font-semibold">브라우저</h3><Rows rows={report.browsers} /></div>
          <div><h3 className="mb-2 font-semibold">나라</h3><Rows rows={report.regions} /></div>
        </div>
      </Section>

      <Section title="많이 본 페이지" note="머문 시간과 내려 본 정도는 가운데 값이에요.">
        <Table
          head={['페이지', '열린 횟수', '첫 화면으로', '머문 시간', '내려 본 정도']}
          rows={report.pages.map(p => [p.label, num(p.views), num(p.landed), p.depth > 0 ? length(p.seconds) : '모름', p.depth > 0 ? `${p.depth}%` : '모름'])}
        />
      </Section>

      <AiCalls tools={report.tools} />

      <Section title="최근 방문" note={`가장 최근 ${report.recent.length}번이에요. 누르면 한 일이 순서대로 나와요.`}>
        <div className="divide-y divide-slate-800">
          {report.recent.map((v, i) => (
            <details key={`${v.start}-${i}`} className="py-3">
              <summary className="cursor-pointer text-sm">
                <span className="font-medium">{moment(v.start)}</span>
                <span className="text-slate-400">
                  {' · '}{v.tags.join(' · ')}{v.active > 0 && ` · ${length(v.active)}`}{v.nth > 1 && ` · ${v.nth}번째 방문`}{v.owner && ' · 내 방문'}
                </span>
              </summary>
              <ol className="mt-3 space-y-1 pl-5 text-sm">
                {v.steps.map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="w-14 shrink-0 text-right tabular-nums text-slate-400">{Math.floor(s.after / 60)}:{String(s.after % 60).padStart(2, '0')}</span>
                    <span className={s.page ? 'font-semibold text-slate-100' : 'text-slate-300'}>{s.text}{s.times > 1 && ` (${s.times}번)`}</span>
                  </li>
                ))}
              </ol>
            </details>
          ))}
        </div>
      </Section>

      <Footnotes report={report} />
      {hidden.untouched > totals.visits && (
        <p className="text-sm text-slate-400">움직임이 없던 방문이 센 방문보다 많아요. 검색 로봇이 늘었을 수 있어요.</p>
      )}
    </>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-bold">{title}</h2>
      {note && <p className="mt-1 text-sm text-slate-400">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Total({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div>
      <dt className="text-sm text-slate-400">{label}</dt>
      <dd>
        <span className="block text-3xl font-bold tabular-nums">{value}</span>
        <span className="block text-xs text-slate-400">{note}</span>
      </dd>
    </div>
  );
}

function Bar({ label, visits, whole, strong }: { label: string; visits: number; whole: number; strong?: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span className={strong ? 'text-base font-semibold' : 'text-slate-300'}>{label}</span>
        <span className="shrink-0 tabular-nums">
          {num(visits)} <span className="inline-block w-10 text-right text-slate-400">{percent(visits, whole)}</span>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-slate-800">
        <div className="h-full rounded-full bg-indigo-500" style={{ width: percent(visits, whole) || '0%' }} />
      </div>
    </div>
  );
}

const list = (rows: Row[]) => rows.map(r => `${r.label} ${num(r.visits)}`).join(', ');

/** What the site asked others for and did not get, whether or not a visitor noticed. */
function Outages({ services }: { services: Report['services'] }) {
  if (services.length === 0) return null;
  return (
    <Section title="답을 주지 못한 외부 서비스" note="트립비가 물었는데 쓸 만한 답이 오지 않은 횟수예요. 화면에는 저장해 둔 값이나 안내가 대신 나가요.">
      <ul className="space-y-3 text-sm">
        {services.map(s => (
          <li key={`${s.label}-${s.why}`}>
            <div className="flex justify-between gap-4">
              <span className="text-slate-200">{s.label}</span>
              <span className="shrink-0 tabular-nums">{num(s.count)}번</span>
            </div>
            <p className="mt-0.5 text-slate-400">{s.why} · 마지막은 {shortDay(s.last)}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function AiCalls({ tools }: { tools: Report['tools'] }) {
  if (tools.length === 0) return null;
  return (
    <Section title="AI가 트립비를 부른 횟수" note="ChatGPT나 Claude 같은 AI가 트립비 도구를 쓴 횟수예요. 방문 수에는 들어가지 않아요.">
      <Table head={['도구', '횟수', '연결 방식']} rows={tools.map(x => [x.label, num(x.count), x.via])} />
    </Section>
  );
}

function FeatureLine({ feature: f }: { feature: Feature }) {
  return (
    <li className="text-sm">
      <div className="flex items-baseline justify-between gap-4">
        <span className={f.result ? 'text-slate-400' : 'font-medium text-slate-200'}>{f.label}</span>
        <span className="shrink-0 tabular-nums">
          {num(f.visits)} <span className="text-slate-400">(모두 {num(f.count)}번)</span>
        </span>
      </div>
      {f.values.length > 0 && <p className="mt-0.5 text-slate-400">{list(f.values)}</p>}
      {f.where.length > 1 && <p className="mt-0.5 text-xs text-slate-400">화면별: {list(f.where)}</p>}
    </li>
  );
}

function Rows({ rows }: { rows: Row[] }) {
  return (
    <ul className="space-y-1.5 text-sm">
      {rows.map(r => (
        <li key={r.label} className="flex justify-between gap-4">
          <span className="text-slate-300">{r.label}</span>
          <span className="shrink-0 tabular-nums">{num(r.visits)}</span>
        </li>
      ))}
    </ul>
  );
}

/** The first column names the row, the second is its main number. A phone shows these two, and the others in a line below. */
function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <>
      <div className="text-sm sm:hidden">
        <p className="flex justify-between gap-4 border-b border-slate-700 pb-2 font-medium text-slate-400"><span>{head[0]}</span><span>{head[1]}</span></p>
        <ul className="divide-y divide-slate-800">
          {rows.map(row => (
            <li key={row.join()} className="py-2">
              <div className="flex justify-between gap-4">
                <span className="text-slate-200">{row[0]}</span>
                <span className="shrink-0 tabular-nums">{row[1]}</span>
              </div>
              <p className="mt-0.5 text-slate-400">{row.slice(2).map((c, i) => `${head[i + 2]} ${c}`).join(' · ')}</p>
            </li>
          ))}
        </ul>
      </div>
      <table className="hidden w-full text-sm sm:table">
        <thead>
          <tr className="border-b border-slate-700 text-slate-400">
            {head.map((h, i) => <th key={h} scope="col" className={`py-2 font-medium ${i === 0 ? 'text-left' : 'pl-4 text-right'}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.join()} className="border-b border-slate-800">
              {row.map((c, i) => <td key={i} className={`py-2 ${i === 0 ? 'text-left text-slate-200' : 'pl-4 text-right tabular-nums'}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Daily({ daily }: { daily: Report['daily'] }) {
  const top = Math.max(1, ...daily.map(d => d.visits));
  return (
    <figure>
      <div className="flex h-32 items-end gap-px sm:gap-1" aria-hidden>
        {daily.map(d => (
          <div key={d.day} title={`${shortDay(d.day)}: 방문 ${d.visits}, 기능 사용 ${d.used}`} className="flex h-full min-w-0 flex-1 flex-col justify-end">
            <div className="rounded-t-sm bg-slate-600" style={{ height: `${((d.visits - d.used) / top) * 100}%` }} />
            <div className="bg-indigo-500" style={{ height: `${(d.used / top) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs tabular-nums text-slate-400" aria-hidden>
        <span>{shortDay(daily[0].day)}</span>
        <span>{shortDay(daily[daily.length - 1].day)}</span>
      </div>
      <figcaption className="mt-2 text-xs text-slate-400">
        날짜별 방문. <span className="text-indigo-300">보라색</span>은 기능을 쓴 방문이고, 가장 많은 날은 {num(top)}번이에요.
      </figcaption>
    </figure>
  );
}

function Footnotes({ report: { hidden, dropped, storage } }: { report: Report }) {
  const left = [
    hidden.untouched > 0 && `화면을 한 번도 건드리지 않은 방문 ${num(hidden.untouched)}(로봇이거나 바로 닫은 창)`,
    hidden.owner > 0 && `내 방문 ${num(hidden.owner)}`,
    hidden.abroad > 0 && `해외 방문 ${num(hidden.abroad)}`,
  ].filter(Boolean).join(', ');
  return (
    <div className="space-y-1 text-sm text-slate-400">
      {left && <p>세지 않은 것: {left}.</p>}
      {dropped > 0 && <p className="text-amber-200">하루 저장 한도를 넘어서 버린 기록이 {num(dropped)}묶음 있어요. 실제 방문은 이보다 많아요.</p>}
      <p>
        유럽 방문과 &lsquo;추적 안 함&rsquo;을 켠 브라우저는 기록하지 않아요. 기록은 90일 뒤 지워져요.
        {storage && ` 저장 공간은 ${megabytes(storage.max)} 중 ${megabytes(storage.used)}를 쓰고 있어요.`}
      </p>
    </div>
  );
}

function OtherDevice() {
  const [code, setCode] = useState('');
  const [failed, setFailed] = useState(false);

  const makeCode = async () => {
    setFailed(false);
    try {
      const res = await fetch('/api/usage/pair', { method: 'POST' });
      if (!res.ok) throw new Error(String(res.status));
      setCode(((await res.json()) as { code: string }).code);
    } catch {
      setFailed(true);
    }
  };
  const signOut = async () => {
    await fetch('/api/usage/login', { method: 'DELETE' }).catch(() => {});
    window.location.reload();
  };

  return (
    <footer className="space-y-3 border-t border-slate-800 pt-6 text-sm">
      <div className="flex flex-wrap gap-5 text-slate-400">
        <button type="button" onClick={makeCode} className="py-2 hover:text-white">다른 기기에서 보기</button>
        <button type="button" onClick={signOut} className="py-2 hover:text-white">이 기기에서 로그아웃</button>
      </div>
      {code && (
        <p className="text-slate-300">
          다른 기기에서 <span className="font-medium text-white">www.tripbudget.my/usage</span>를 열고 이 코드를 넣으세요.
          <strong className="mt-2 block font-mono text-2xl tracking-widest text-white">{code.slice(0, 4)}-{code.slice(4)}</strong>
          <span className="mt-1 block text-slate-400">10분 동안 한 번만 쓸 수 있어요. 로그인한 기기의 방문은 &lsquo;내 방문&rsquo;으로 따로 세요.</span>
        </p>
      )}
      {failed && <p role="alert" className="text-rose-300">코드를 만들지 못했어요. 잠시 뒤 다시 해 보세요.</p>}
    </footer>
  );
}
