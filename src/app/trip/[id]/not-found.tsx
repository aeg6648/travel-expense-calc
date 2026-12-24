import Link from 'next/link';

export default function SharedTripNotFound() {
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <p className="text-5xl mb-3" aria-hidden>🗺️</p>
        <h1 className="text-2xl font-bold text-slate-100 mb-2">공개되지 않은 여행이에요</h1>
        <p className="text-sm text-slate-300 mb-6 leading-relaxed break-keep">주소가 잘렸거나, 만든 사람이 공유를 멈췄을 수 있어요. 링크를 보내 준 사람에게 다시 받아 보세요.</p>
        <Link href="/" className="inline-block px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold">TRIP-B 홈으로</Link>
      </div>
    </div>
  );
}
