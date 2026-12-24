import type { Metadata } from 'next';
import UsageOptOut from '@/components/usage/UsageOptOut';
import { KEEP_DAYS } from '@/lib/usage/store';

// This page has to match what the code really does. When something new is
// stored or sent to another company, change this page in the same commit.

export const metadata: Metadata = {
  title: '개인정보처리방침 - TRIP-B 트립비',
  description: '트립비가 어떤 정보를 왜, 얼마나 오래 다루는지와 이용 기록을 끄는 방법을 설명합니다.',
  alternates: { canonical: '/privacy' },
};

const ITEMS = [
  {
    when: '사이트를 둘러볼 때 (이용 기록)',
    what: '본 페이지, 누른 기능, 고른 조건(예산대·기간·도시처럼 정해진 선택지), 머문 시간과 내려 본 정도, 화면을 건드렸는지, 기기 종류, 앱 안 브라우저나 설치한 앱으로 열었는지, 들어온 경로(검색·SNS 등), 접속 국가, 몇 번째 방문인지, 로그인 여부, 화면 오류 종류',
    why: '어떤 기능이 쓰이고 어디서 막히는지 보고 고치기 위해',
    until: `${KEEP_DAYS}일 뒤 자동 삭제`,
    note: 'IP 주소, 이름, 이메일, 직접 적은 글은 이용 기록에 넣지 않습니다. 한 번의 방문은 임의로 만든 번호로 묶고, 이 번호는 탭을 닫으면 사라집니다. AI 도구 연결(MCP)과 공개 API는 도구별로 불린 횟수만, 지도 검색이나 환율처럼 트립비가 물어보는 외부 서비스는 답을 받지 못한 횟수만 셉니다.',
  },
  {
    when: '구글로 로그인할 때',
    what: '구글 계정 고유 번호, 이름, 이메일, 프로필 사진 주소',
    why: '내 일정을 계정별로 나누어 보여 주기 위해',
    until: '로그아웃할 때까지',
    note: '트립비 서버가 아니라 이 브라우저에만 저장합니다.',
  },
  {
    when: '일정을 만들 때',
    what: '여행 이름, 나라와 도시, 날짜, 예산, 활동, 메모, 짐 체크리스트',
    why: '일정을 다시 보고 고칠 수 있게 하기 위해',
    until: '일정을 지우거나 브라우저의 사이트 데이터를 지울 때까지',
    note: '이 브라우저에만 저장하며, 로그아웃해도 남습니다. 아직 떠나지 않은 여행을 열면 그 시기의 날씨와 행사를 찾으려고 도시와 날짜만 서버로 보내고, 저장하지 않습니다.',
  },
  {
    when: '일정을 공유할 때',
    what: '여행 이름, 나라와 도시, 날짜, 활동, 메모와 비용(끄면 보내지 않음), 직접 적은 표시 이름. 구글 이름으로 공유하면 프로필 사진 주소',
    why: '공유 링크로 일정을 보여 주기 위해',
    until: '공유를 중지할 때까지',
    note: '서버에 저장하며, 링크를 아는 사람은 로그인 없이 볼 수 있습니다. 전체 예산과 짐 체크리스트는 보내지 않습니다. 이름을 비워 두면 ‘익명의 여행자’로 보입니다. 여행의 ‘공유’에서 공유를 중지하면 서버에서 지웁니다. 공유한 일정을 바꾸거나 지울 수 있는 열쇠는 처음 공유한 브라우저에만 있습니다. 그 브라우저에 일정이 없으면 아래 이메일로 링크 주소를 보내 주세요. 2026년 12월 24일 전에 공유한 일정에는 구글 계정 고유 번호가 함께 저장되어 있고, 한 번 업데이트하면 지워집니다.',
  },
  {
    when: 'AI 코스를 요청할 때',
    what: '적은 요청 글, 여행 이름, 나라와 도시, 며칠째 일정인지와 떠나는 달, 인원, 일정에 이미 넣은 활동 이름',
    why: '코스를 만들기 위해',
    until: '받은 코스를 3일. 적은 글 자체는 저장하지 않습니다',
    note: '코스는 구글 Gemini가 만듭니다. 구글은 약관에서 받은 내용을 서비스 개선에 쓰거나 검토자가 읽을 수 있다고 밝히고 있으니, 이름이나 연락처 같은 개인정보는 적지 마세요.',
  },
  {
    when: '장소를 찾거나 지도를 볼 때',
    what: '검색한 장소 이름, 지도에 표시할 일정 속 장소, 여행하는 도시',
    why: '위치를 찾아 지도에 보여 주기 위해',
    until: '찾은 위치를 30일까지. 적은 검색어 자체와 누가 검색했는지는 저장하지 않습니다',
    note: '방문자가 지금 어디에 있는지는 묻지 않습니다. 완성 일정이나 AI 코스를 담으면 그 장소들의 위치를 자동으로 찾습니다. 지도 그림은 지도를 열 때만 OpenStreetMap에서 바로 내려받습니다.',
  },
  {
    when: 'AI 코스, 장소 검색, 이용 기록을 서버로 보낼 때',
    what: 'IP 주소',
    why: '한 곳에서 지나치게 많이 보내는 것을 막기 위해',
    until: '저장소에 쓰지 않고, 횟수를 세는 동안 서버 메모리에만 잠시 둡니다',
    note: '',
  },
  {
    when: '이메일로 문의할 때',
    what: '이메일 주소와 문의 내용',
    why: '답변하기 위해',
    until: '삭제를 요청할 때까지',
    note: '',
  },
];

const COMPANIES = [
  {
    name: 'Vercel Inc. (미국)',
    href: 'https://vercel.com/legal/privacy-notice',
    does: '서버 운영, 방문 통계',
    gets: '접속 기록(IP 주소, 브라우저 종류, 요청한 주소)과 서버를 거치는 정보',
  },
  {
    name: 'Redis Inc. (미국)',
    href: 'https://redis.io/legal/privacy-policy/',
    does: '서버 저장소 운영',
    gets: '이용 기록, 공유한 일정, AI 코스와 장소 검색의 임시 저장본',
  },
  {
    name: 'Google LLC (미국)',
    href: 'https://policies.google.com/privacy?hl=ko',
    does: '로그인, 방문 통계, 광고, AI 코스',
    gets: 'IP 주소, 쿠키, 본 페이지, AI 코스 요청 내용',
  },
  {
    name: 'komoot GmbH (독일)',
    href: 'https://www.komoot.com/privacy',
    does: '장소 이름으로 위치 찾기',
    gets: '검색한 장소 이름, 여행하는 도시',
  },
  {
    name: 'OpenStreetMap Foundation (영국)',
    href: 'https://osmfoundation.org/wiki/Privacy_Policy',
    does: '장소 이름으로 위치 찾기, 일정의 지도 그림 제공',
    gets: '검색한 장소 이름, 여행하는 도시. 지도를 열면 브라우저의 IP 주소와 종류, 보고 있는 지도 구역',
  },
  {
    name: 'Unsplash Inc. (캐나다)',
    href: 'https://unsplash.com/privacy',
    does: '배경 사진 제공',
    gets: '사진을 내려받는 브라우저의 IP 주소와 종류',
  },
  {
    name: 'Flagpedia.net (체코)',
    href: 'https://flagpedia.net/about',
    does: '국기 그림 제공',
    gets: '그림을 내려받는 브라우저의 IP 주소와 종류',
  },
];

const HELP = [
  { name: '개인정보침해 신고센터', phone: '118', href: 'https://privacy.kisa.or.kr' },
  { name: '개인정보 분쟁조정위원회', phone: '1833-6972', href: 'https://www.kopico.go.kr' },
  { name: '경찰청 사이버범죄 신고시스템', phone: '182', href: 'https://ecrm.police.go.kr' },
];

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 space-y-3">
      <h2 className="text-2xl font-semibold text-slate-100">{title}</h2>
      {children}
    </section>
  );
}

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300 underline">
      {children}
    </a>
  );
}

function Mail() {
  return (
    <a href="mailto:snusmh@gmail.com" className="text-indigo-400 hover:text-indigo-300 underline">
      snusmh@gmail.com
    </a>
  );
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mt-2 grid grid-cols-[4rem_1fr] gap-x-3 gap-y-1">
      {rows.map(([name, text]) => (
        <div key={name} className="contents">
          <dt className="text-slate-400">{name}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-[#0f1117] text-slate-300 leading-relaxed py-12 px-4">
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-4xl font-bold mb-2 text-slate-100">개인정보처리방침</h1>
          <p className="text-slate-400">시행일: 2026년 12월 24일</p>
        </div>

        <ul className="list-disc space-y-2 rounded-xl border border-slate-700 bg-slate-800/40 py-4 pl-9 pr-4">
          <li>이름이나 연락처를 적지 않아도 여행 경비를 계산할 수 있습니다.</li>
          <li>만든 일정은 이 브라우저에만 저장됩니다. ‘공유’를 누른 일정은 서버에도 저장됩니다.</li>
          <li>AI 코스와 장소 검색에 적은 내용은 결과를 만들기 위해 서버와 외부 회사로 전달됩니다.</li>
          <li>어떤 기능이 쓰이는지 이름 없이 기록합니다. 아래 스위치로 끌 수 있습니다.</li>
          <li>방문 통계와 광고에 구글 쿠키를 씁니다.</li>
        </ul>

        <Section title="1. 다루는 정보">
          <div className="grid gap-3">
            {ITEMS.map(item => (
              <div key={item.when} className="rounded-xl border border-slate-700 p-4">
                <h3 className="font-semibold text-slate-100">{item.when}</h3>
                <Rows rows={[['정보', item.what], ['목적', item.why], ['보관', item.until]]} />
                {item.note && <p className="mt-2 text-slate-400">{item.note}</p>}
              </div>
            ))}
          </div>
        </Section>

        <Section id="usage-off" title="2. 이용 기록 끄기">
          <UsageOptOut />
          <p>
            끄면 이 브라우저에서는 이용 기록을 더 보내지 않습니다. 유럽에서 접속했거나 브라우저에서 추적 거부
            신호(DNT, GPC)를 켠 경우에는 처음부터 기록하지 않습니다. 이미 남은 기록은 누구의 것인지 알 수 없어
            따로 찾아 지울 수 없으며, {KEEP_DAYS}일이 지나면 지워집니다.
          </p>
        </Section>

        <Section title="3. 쿠키와 광고">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>구글 애널리틱스</strong>: 방문자 수와 본 페이지를 세려고 _ga로 시작하는 쿠키를 씁니다(기본 2년).
              구글에는 방문 기록이 2개월, 방문자를 구분하는 값이 마지막 방문부터 14개월 동안 남습니다.{' '}
              <Ext href="https://tools.google.com/dlpage/gaoptout?hl=ko">차단 프로그램</Ext>으로 막을 수 있고, 구글이
              이 정보를 어떻게 쓰는지는{' '}
              <Ext href="https://policies.google.com/technologies/partner-sites?hl=ko">구글 안내</Ext>에 있습니다.
            </li>
            <li>
              <strong>구글 애드센스</strong>: 구글과{' '}
              <Ext href="https://support.google.com/admanager/answer/94149?hl=ko">다른 광고 회사</Ext>는 쿠키를 사용해 이
              사이트나 다른 사이트를 방문한 기록을 바탕으로 광고를 보여 줍니다. 구글의 맞춤 광고는{' '}
              <Ext href="https://www.google.com/settings/ads">광고 설정</Ext>에서, 다른 광고 회사의 맞춤 광고 쿠키는{' '}
              <Ext href="https://optout.aboutads.info/">aboutads.info</Ext>에서 끌 수 있습니다.
            </li>
            <li>
              <strong>Vercel 방문 통계</strong>: 쿠키 없이 방문 수를 셉니다. 방문을 구분하는 값은 24시간 뒤 버려집니다.
            </li>
            <li>
              <strong>이 브라우저의 저장 공간</strong>: 로그인 정보, 일정, 방문 횟수, 닫은 안내, 마지막으로 보여 준 배경
              사진, 이용 기록을 껐는지를 저장합니다. 인터넷이 끊겨도 일정을 볼 수 있도록 홈 화면을 여는 데 필요한
              파일(몇 MB)도 저장합니다.
            </li>
          </ul>
          <p>
            브라우저 설정에서 쿠키와 사이트 데이터를 막거나 지울 수 있습니다. 사이트 데이터를 지우면 이 브라우저에 만든
            일정도 함께 지워집니다.
          </p>
        </Section>

        <Section title="4. 맡기는 곳과 나라 밖 이전">
          <p>
            서버와 저장소가 미국에 있어 아래 정보는 나라 밖으로 전송됩니다. 해당 기능을 쓰는 때에 암호화된
            연결(HTTPS)로 보냅니다.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {COMPANIES.map(c => (
              <div key={c.name} className="rounded-xl border border-slate-700 p-4">
                <h3 className="font-semibold"><Ext href={c.href}>{c.name}</Ext></h3>
                <Rows rows={[['하는 일', c.does], ['정보', c.gets]]} />
              </div>
            ))}
          </div>
          <p>
            위 ‘다루는 정보’에 적은 기간이 지나면 서버 저장소에서 지웁니다. 각 회사가 직접 받은 정보의 보관 기간과
            연락처는 회사 이름을 누르면 나오는 안내를 따릅니다. 로그인, 공유, AI 코스, 장소 검색, 지도는 쓰지 않으면 관련
            정보가 전달되지 않습니다. 접속 기록은 사이트를 보여 주는 데 필요해 거부할 수 없습니다.
          </p>
          <p>
            항공권·숙소 가격(마이리얼트립), 블로그 글(네이버), 환율(open.er-api.com)을 조회할 때는
            도시, 날짜, 인원처럼 고른 조건만 보내고 방문자가 누구인지는 보내지 않습니다.
          </p>
          <p>이 밖에는 법에 따라 요구받은 경우가 아니면 다른 곳에 정보를 넘기지 않습니다.</p>
        </Section>

        <Section title="5. 보호와 삭제">
          <p>
            이용 기록은 운영자만 볼 수 있습니다. 보관 기간이 지난 기록은 저장소가 자동으로 지우고, 삭제를 요청받은
            정보는 되살릴 수 없게 지웁니다.
          </p>
        </Section>

        <Section title="6. 이용자의 권리">
          <p>
            자신의 정보를 보여 달라, 고쳐 달라, 지워 달라, 그만 써 달라고 언제든 요청할 수 있습니다. <Mail />로 보내
            주세요. 공유한 일정에 관한 요청이면 링크 주소를 함께 적어 주세요.
          </p>
        </Section>

        <Section title="7. 문의와 신고">
          <p>개인정보 보호책임자: 트립비 운영자, <Mail /></p>
          <p>개인정보 침해에 대한 신고와 상담은 다음 기관에서도 받습니다.</p>
          <ul className="list-disc space-y-1 pl-5">
            {HELP.map(h => (
              <li key={h.name}><Ext href={h.href}>{h.name}</Ext> (국번 없이 {h.phone})</li>
            ))}
          </ul>
        </Section>

        <Section title="8. 바뀐 내용">
          <p>
            2026년 12월 24일: 이용 기록을 새로 남기기 시작했습니다. 이전 방침에는 입력한 정보가 서버로 전송되지
            않는다고 적혀 있었지만 일정 공유, AI 코스, 장소 검색에서는 전송되므로, 전체 내용을 실제 동작에 맞게
            고쳤습니다.
          </p>
          <p>
            2026년 12월 24일: 공유한 일정을 ‘공유 중지’로 바로 지울 수 있게 했고, 새로 공유할 때는 구글 계정 고유
            번호를 저장하지 않습니다. 일정의 지도 그림은 구글 대신 OpenStreetMap에서 받고, 장소 이름도 OpenStreetMap
            재단에 보내 위치를 찾습니다. AI 코스 요청 글과 검색어는 서버에 저장하지 않습니다.
          </p>
          <p>내용이 바뀌면 이 자리에 날짜와 함께 적습니다.</p>
        </Section>
      </div>
    </div>
  );
}
