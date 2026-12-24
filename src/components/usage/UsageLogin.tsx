'use client';

import { useState } from 'react';

const PROBLEMS: Record<number, string> = {
  401: '맞지 않는 열쇠나 코드예요. 코드는 만든 지 10분이 지나거나 한 번 쓰면 못 써요.',
  429: '여러 번 틀려서 잠시 막아 뒀어요. 10분 뒤에 다시 해 보세요.',
  503: '코드를 확인하지 못했어요. 운영자 열쇠를 넣거나 잠시 뒤 다시 해 보세요.',
};

export default function UsageLogin() {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      const res = await fetch('/api/usage/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: typed }),
      });
      if (res.ok) {
        window.location.reload();
        return;
      }
      setProblem(PROBLEMS[res.status] ?? `로그인하지 못했어요. 잠시 뒤 다시 해 보세요. (오류 ${res.status})`);
    } catch {
      setProblem('인터넷 연결을 확인하고 다시 해 보세요.');
    }
    setBusy(false);
  };

  return (
    <form onSubmit={signIn} className="max-w-sm mx-auto mt-16 space-y-4">
      <h1 className="text-xl font-bold">이용 기록</h1>
      <label htmlFor="owner-key" className="block text-sm text-slate-300">
        운영자 열쇠, 또는 다른 기기에서 만든 8자리 코드
      </label>
      <input
        id="owner-key"
        value={typed}
        onChange={e => setTyped(e.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        className="w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 font-mono text-slate-100 focus:border-indigo-500 focus:outline-none"
      />
      {problem && <p role="alert" className="text-sm text-rose-300">{problem}</p>}
      <button
        type="submit"
        disabled={busy || typed.trim() === ''}
        className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
      >
        {busy ? '확인하는 중' : '들어가기'}
      </button>
    </form>
  );
}
