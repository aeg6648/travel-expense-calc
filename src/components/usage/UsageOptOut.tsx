'use client';

import { useEffect, useState } from 'react';
import { isOptedOut, isRecordable, setOptedOut } from '@/lib/usage/client';

/** Switch on the privacy page that stops usage records from this browser. */
export default function UsageOptOut() {
  const [status, setStatus] = useState<'checking' | 'on' | 'off' | 'excluded'>('checking');

  useEffect(() => {
    setStatus(isOptedOut() ? 'off' : isRecordable() ? 'on' : 'excluded');
  }, []);

  if (status === 'checking') return <div className="h-20" aria-hidden />;
  if (status === 'excluded') {
    return (
      <p className="rounded-xl border border-slate-700 p-4 text-slate-300">
        이 브라우저는 접속 지역이나 &lsquo;추적 안 함&rsquo; 설정 때문에 이미 기록하지 않고 있습니다.
      </p>
    );
  }

  const on = status === 'on';
  const change = () => {
    setOptedOut(on);
    setStatus(on ? 'off' : 'on');
  };
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-700 p-4">
      <p id="usage-switch" className="text-slate-300">
        <strong className="block text-slate-100">이 브라우저의 이용 기록</strong>
        {on ? '기록하고 있습니다.' : '기록하지 않습니다. 브라우저의 사이트 데이터를 지우면 이 설정도 지워집니다.'}
      </p>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby="usage-switch"
        onClick={change}
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? 'bg-indigo-500' : 'bg-slate-600'}`}
      >
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-[left] ${on ? 'left-7' : 'left-1'}`} />
      </button>
    </div>
  );
}
