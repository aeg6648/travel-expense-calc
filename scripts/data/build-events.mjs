// Writes src/data/events.json: festivals, public holidays abroad and opening
// seasons that change a trip. Usage: node scripts/data/build-events.mjs <research folder> src/data
//
// The research file (events.json) holds the dates with the page each one was
// read on. The Korean texts below only repeat what that page says.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const [, , from, to] = process.argv;
const list = JSON.parse(readFileSync(path.join(from, 'events.json'), 'utf8'));

// kind: fest = worth going for, crowd = locals travel or have days off, closed = something shuts, season = open only then
const TEXT = {
  'jp-new-year': ['crowd', '일본 연말연시', '이 기간 노조미 신칸센은 전 좌석 지정석이라 자유석이 없어요.'],
  'sapporo-snow-festival': ['fest', '삿포로 눈축제', '오도리·쓰도무·스스키노 세 회장이 모두 같은 8일 동안 열려요.'],
  'yokohama-green-expo-2027': ['fest', '요코하마 국제원예박람회', '도쿄 옆 요코하마에서 반년 동안 열려요.'],
  'golden-week': ['crowd', '일본 골든위크', '4월 29일과 5월 3~5일이 일본 공휴일이고, 5월 1~5일은 주말까지 이어 5일 연휴예요.'],
  'wmg-kansai-2027': ['crowd', '월드마스터스게임즈 간사이', '간사이 전역에서 열리는 생활체육 대회예요. 주최 측은 해외 참가자 2만 명을 목표로 잡았어요.'],
  'gion-matsuri-saki': ['fest', '기온마쓰리 앞 행렬', '행렬 전 사흘(7월 14~16일)의 밤 축제에도 사람이 몰려요.'],
  'gion-matsuri-ato': ['fest', '기온마쓰리 뒤 행렬', '수레가 11기로 앞 행렬(23기)보다 작아요.'],
  'tenjin-matsuri': ['fest', '덴진마쓰리', '25일 밤 오카와강에서 배 행렬과 불꽃놀이가 열려요.'],
  obon: ['crowd', '일본 오봉', '비행기, 기차, 고속버스 좌석이 미리 매진돼요.'],
  'jp-september-holidays': ['crowd', '일본 9월 연휴', '9월 18~20일 사흘 연휴와 23일(목) 하루로 나뉘어요. 2027년에는 5일 연속 실버위크가 없어요.'],
  'tw-lunar-new-year': ['crowd', '대만 춘절 연휴', '관공서가 7일 연속 쉬어요. 설날 당일은 2월 6일(토)이에요.'],
  'taiwan-lantern-festival': ['fest', '타이완 등불축제', '2027년 개최지는 먀오리예요. 고속철 먀오리역 옆에서 열려요.'],
  'pingxi-sky-lantern': ['fest', '핑시 천등축제', '기간 내내 천등을 날리는 것은 아닐 수 있어요. 날짜별 프로그램은 아직 안 나왔어요.'],
  songkran: ['fest', '송끄란', '태국 새해 물축제예요. 사흘 모두 공휴일이에요.'],
  'loy-krathong-yi-peng': ['fest', '러이끄라통·이펭', '2026년에는 러이끄라통이 11월 24일, 치앙마이 이펭이 11월 23~25일이었어요.', 11],
  'vn-tet': ['crowd', '베트남 뗏(설) 연휴', '공무원 기준으로 7일 연속 쉬어요. 설날 당일은 2월 6일(토)이에요.'],
  'vn-national-day': ['crowd', '베트남 국경절 연휴', '공무원 기준으로 4일 연속 쉬어요.'],
  'danang-fireworks-diff': ['fest', '다낭 국제 불꽃축제', '2027년은 5~7월이라고만 나왔어요. 2026년에는 5월 30일~7월 11일이었어요.', 6],
  nyepi: ['closed', '녜피(침묵의 날)', '발리 공항이 24시간 닫아요. 2026년에는 당일 오전 6시부터 다음 날 오전 6시까지였고, 2027년 시각은 공지 전이에요.'],
  'id-eid': ['crowd', '인도네시아 이둘피트리(르바란)', '단체 휴무일과 녜피를 이으면 3월 6~15일 긴 연휴가 돼요. 종교상 날짜는 달을 보고 확정해요.'],
  'id-eid-al-adha': ['crowd', '인도네시아 희생절', '전국 공휴일이에요. 종교상 날짜는 달을 보고 확정해요.'],
  'id-ramadan': ['crowd', '인도네시아 라마단', '정부가 달을 보고 확정해요. 종교부 달력에는 2월 8일 시작으로 적혀 있어요.', 2],
  'hk-new-year-countdown': ['fest', '홍콩 새해 불꽃놀이', '자정부터 15분 동안 빅토리아항에서 쏴요.'],
  'hk-lunar-new-year': ['crowd', '홍콩 춘절 연휴', '6일(토), 8일(월), 9일(화)이 공휴일이라 일요일까지 4일 연속 쉬어요.'],
  'hk-cny-fireworks': ['fest', '홍콩 춘절 불꽃놀이', '시작 시각은 아직 공지 전이에요.'],
  'cn-spring-festival': ['crowd', '중국 춘절 연휴', '중국 전역이 9일 연속 쉬어요.'],
  'cn-labour-day': ['crowd', '중국 노동절 연휴', '중국 전역이 5일 연속 쉬어요.'],
  'cn-national-day': ['crowd', '중국 국경절 연휴', '중국 전역이 7일 연속 쉬어요.'],
  sinulog: ['fest', '시눌로그 축제', '세부에서 해마다 1월에 여는 산토니뇨 축제예요.'],
  'ph-holy-week': ['crowd', '필리핀 성주간', '성목요일과 성금요일이 모두 전국 공휴일이에요.'],
  'sg-chinese-new-year': ['crowd', '싱가포르 춘절', '6~7일이 공휴일이고, 일요일에 쉬는 직장은 8일(월)도 쉬어요.'],
  'sg-national-day': ['crowd', '싱가포르 국경일', '월요일이라 주말과 이어지는 3일 연휴예요.'],
  'sg-f1': ['crowd', '싱가포르 F1 그랑프리', '도심 도로를 막고 사흘 동안 열려요.'],
  'my-ramadan': ['crowd', '말레이시아 라마단', '달을 보고 정해서 하루 바뀔 수 있어요.'],
  'my-hari-raya': ['crowd', '말레이시아 하리라야', '라마단이 끝나고 맞는 전국 공휴일이에요. 달을 보고 정해서 바뀔 수 있어요.'],
  'my-hari-raya-haji': ['crowd', '말레이시아 희생절', '전국 공휴일이에요. 달을 보고 정해서 바뀔 수 있어요.'],
  naadam: ['fest', '나담 축제', '몽골 공휴일은 7월 10~15일 엿새예요.'],
  holi: ['fest', '홀리', '인도 중앙정부 공휴일이에요.'],
  diwali: ['fest', '디왈리', '인도 중앙정부 공휴일이에요.'],
  'ae-ramadan': ['crowd', '아랍에미리트 라마단', '달을 보고 하루 이틀 전에 확정해요. 2026년에는 2월 18일~3월 19일이었어요.', 2],
  'eg-ramadan': ['crowd', '이집트 라마단', '달을 보고 하루 이틀 전에 확정해요. 2026년에는 2월 19일에 시작했어요.', 2],
  'ma-ramadan': ['crowd', '모로코 라마단', '달을 보고 하루 이틀 전에 확정해요. 2026년에는 2월 19일에 시작했어요.', 2],
  'tr-ramadan': ['crowd', '튀르키예 라마단', '종교청이 천문 계산으로 미리 정한 날짜예요.'],
  'tr-eid-al-fitr': ['crowd', '튀르키예 라마단 바이람', '라마단이 끝나고 사흘 동안 이어지는 명절이에요.'],
  'tr-eid-al-adha': ['crowd', '튀르키예 희생절', '나흘 동안 이어지는 명절이에요.'],
  'sydney-nye': ['fest', '시드니 새해 불꽃놀이', '하버에서 밤 9시와 자정 두 번 쏴요.'],
  'australian-open': ['fest', '호주오픈 테니스', '본선은 1월 17일(일)에 시작해요.'],
  'vivid-sydney': ['fest', '비비드 시드니', '항구 일대에 무료 조명 산책길이 열려요.'],
  'zurich-christmas-market': ['fest', '취리히 중앙역 크리스마스 마켓', '2026년에는 11월 19일~12월 24일이었어요.', 12],
  'prague-christmas-market-2026': ['fest', '프라하 크리스마스 마켓', '크리스마스가 지나도 1월 6일까지 열어요.'],
  'prague-christmas-market': ['fest', '프라하 크리스마스 마켓', '2026년에는 11월 28일~이듬해 1월 6일이었어요.', 12],
  oktoberfest: ['fest', '옥토버페스트', '뮌헨에서 16일 동안 열려요.'],
  'munich-christmas-market': ['fest', '뮌헨 마리엔 광장 크리스마스 마켓', '2026년에는 11월 20일~12월 24일이었어요.', 12],
  'bastille-day': ['fest', '프랑스 혁명 기념일', '프랑스 공휴일이에요.'],
  'venice-carnival': ['fest', '베네치아 카니발', '사순절 전까지 이어지는 가면 축제예요.'],
  keukenhof: ['season', '쾨켄호프 튤립 공원', '1년에 이때만 문을 열어요. 매일 오전 8시~오후 7시예요.'],
  'queenstown-ski-coronet': ['season', '코로넷피크 스키장', '날씨에 따라 여는 날이 바뀔 수 있어요.'],
  'queenstown-ski-remarkables': ['season', '리마커블스 스키장', '날씨에 따라 여는 날이 바뀔 수 있어요.'],
  'thanksgiving-us': ['crowd', '미국 추수감사절', '미국 연방 공휴일이에요.'],
};
// Left out: only a second-hand source, or the page could not be opened again.
const SKIP = new Set(['dashain', 'istanbul-tulip-festival']);

// Who announced it, in Korean: visitors cannot read most of the originals.
const ORG = {
  "Trhy Praha (organiser)": '프라하 크리스마스 마켓 주최 측',
  "JR東海 (JR Central)": 'JR도카이',
  "Hong Kong Tourism Board": '홍콩관광청',
  "City of Sydney": '시드니시',
  "Australian Open (Tennis Australia)": '호주 오픈',
  "Sinulog Foundation Inc.": '시눌룩 재단',
  "Carnevale di Venezia": '베네치아 카니발',
  "さっぽろ雪まつり実行委員会": '삿포로 눈축제 실행위원회',
  "行政院人事行政總處 (DGPA)": '대만 행정원 인사행정총처',
  "Bộ Nội vụ (Ministry of Home Affairs)": '베트남 내무부',
  "国务院办公厅 (State Council General Office)": '중국 국무원 판공청',
  "GovHK": '홍콩 정부',
  "Ministry of Manpower (MOM)": '싱가포르 인력부',
  "Leisure and Cultural Services Department (info.gov.hk)": '홍콩 레저문화사무서',
  "Bahagian Kabinet, Jabatan Perdana Menteri (BKPP)": '말레이시아 총리실',
  "Diyanet İşleri Başkanlığı": '튀르키예 종무청',
  "交通部觀光署 (Taiwan Tourism Administration)": '대만 교통부 관광서',
  "交通部觀光署 觀光多媒體開放資料": '대만 교통부 관광서',
  "Kemenko PMK (Joint decree of three ministers)": '인도네시아 인간개발문화조정부',
  "Keukenhof": '쾨켄호프',
  "公益社団法人2027年国際園芸博覧会協会": '2027년 국제원예박람회협회',
  "DoPT, Government of India": '인도 인사훈련부',
  "Official Gazette of the Philippines (Proclamation No. 1427)": '필리핀 관보(포고령 1427호)',
  "ธนาคารแห่งประเทศไทย (Bank of Thailand)": '태국 중앙은행',
  "内閣府 (Cabinet Office)": '일본 내각부',
  "ワールドマスターズゲームズ2027関西 組織委員会": '월드마스터스게임즈 2027 간사이 조직위원회',
  "Vivid Sydney (Destination NSW)": '비비드 시드니',
  "Coronet Peak (NZSki)": '코로넷피크 스키장',
  "The Remarkables (NZSki)": '리마커블스 스키장',
  "enaadam.mn (National Naadam)": '몽골 나담 공식 사이트',
  "Service-Public.fr (French government)": '프랑스 정부',
  "京都市観光協会": '교토시 관광협회',
  "大阪天満宮 (Osaka Tenmangu)": '오사카 덴만구',
  "Japan National Tourism Organization (JNTO)": '일본정부관광국(JNTO)',
  "Landeshauptstadt München / oktoberfest.de": '뮌헨시 옥토버페스트',
  "Formula 1": '포뮬러 1',
  "U.S. Office of Personnel Management (OPM)": '미국 연방인사관리처',
  "Tourism Authority of Thailand (TAT Newsroom)": '태국관광청',
  "Polarzauber (organiser)": '취리히 크리스마스 마켓 주최 측',
  "Landeshauptstadt München (muenchen.de)": '뮌헨시',
  "The Official Platform of the UAE Government": '아랍에미리트 정부',
  "Egypt's Dar Al-Ifta": '이집트 다르 알이프타',
  "وزارة الأوقاف والشؤون الإسلامية (Ministry of Habous)": '모로코 종교부',
  "Kementerian Agama (SIHAT)": '인도네시아 종교부',
  "Danang FantastiCity": '다낭시 관광 공식 사이트',
};
const orgOf = name => { const n = name.replace(/ \([^)]*official[^)]*\)/i, ''); if (!ORG[n]) throw new Error(`add a Korean name for "${n}"`); return ORG[n]; };

const out = [];
for (const e of list) {
  if (SKIP.has(e.id)) continue;
  const t = TEXT[e.id];
  if (!t) { console.log('no text for', e.id); continue; }
  const [kind, name, tip, month] = t;
  if (!e.start && !month) console.log('no month for', e.id);
  out.push({ id: e.id, kind, country: e.country, cities: e.cities, name, start: e.start ?? null, end: e.end ?? null, ...(e.start ? {} : { month }), tip, org: orgOf(e.source.org), url: e.source.url });
}
out.sort((a, b) => (a.start ?? `9${a.month}`).localeCompare(b.start ?? `9${b.month}`));
writeFileSync(path.join(to, 'events.json'), `[\n${out.map(e => '  ' + JSON.stringify(e)).join(',\n')}\n]\n`);
console.log(out.length, 'events');
for (const id of Object.keys(TEXT)) if (!list.some(e => e.id === id)) console.log('text without event', id);
