import type { KLang } from '@/lib/korea';

// Airline names for visitors who cannot read the Korean ones in the live
// results. Keys are IATA codes; an airline missing here is shown by its code.
const EN: Record<string, string> = {
  '4V': 'Fly Gangwon', '5J': 'Cebu Pacific', '7C': 'Jeju Air', '9C': 'Spring Airlines', AA: 'American Airlines', AC: 'Air Canada', AF: 'Air France', AK: 'AirAsia', AY: 'Finnair',
  BA: 'British Airways', BR: 'EVA Air', BX: 'Air Busan', CA: 'Air China', CI: 'China Airlines', CX: 'Cathay Pacific', CZ: 'China Southern', D7: 'AirAsia X', DL: 'Delta Air Lines',
  EK: 'Emirates', EY: 'Etihad Airways', FM: 'Shanghai Airlines', GA: 'Garuda Indonesia', HO: 'Juneyao Air', HU: 'Hainan Airlines', HX: 'Hong Kong Airlines', IT: 'Tigerair Taiwan',
  JL: 'Japan Airlines', JQ: 'Jetstar', JX: 'Starlux Airlines', KE: 'Korean Air', KL: 'KLM', LH: 'Lufthansa', LJ: 'Jin Air', LO: 'LOT Polish Airlines', MF: 'Xiamen Airlines',
  MH: 'Malaysia Airlines', MM: 'Peach', MU: 'China Eastern', NH: 'ANA', OZ: 'Asiana Airlines', PR: 'Philippine Airlines', QF: 'Qantas', QR: 'Qatar Airways', RF: 'Aero K', RS: 'Air Seoul',
  SC: 'Shandong Airlines', SQ: 'Singapore Airlines', TG: 'Thai Airways', TK: 'Turkish Airlines', TR: 'Scoot', TW: 'T’way Air', UA: 'United Airlines', UO: 'HK Express', VJ: 'VietJet Air',
  VN: 'Vietnam Airlines', WS: 'WestJet', XJ: 'Thai AirAsia X', YP: 'Air Premia', Z2: 'Philippines AirAsia', ZE: 'Eastar Jet', ZG: 'ZIPAIR', ZH: 'Shenzhen Airlines',
};

// The names these airlines use themselves in Japanese and in traditional
// Chinese. One that uses its English name there is left out.
const JA: Record<string, string> = {
  '5J': 'セブパシフィック航空', '7C': 'チェジュ航空', '9C': '春秋航空', AK: 'エアアジア', BR: 'エバー航空', BX: 'エアプサン', CA: '中国国際航空', CI: 'チャイナエアライン', CX: 'キャセイパシフィック航空', CZ: '中国南方航空',
  FM: '上海航空', GA: 'ガルーダ・インドネシア航空', HO: '吉祥航空', HU: '海南航空', HX: '香港航空', IT: 'タイガーエア台湾', JL: '日本航空（JAL）', JQ: 'ジェットスター', JX: 'スターラックス航空', KE: '大韓航空',
  LJ: 'ジンエアー', MF: '厦門航空', MH: 'マレーシア航空', MU: '中国東方航空', OZ: 'アシアナ航空', PR: 'フィリピン航空', RS: 'エアソウル', SC: '山東航空', SQ: 'シンガポール航空', TG: 'タイ国際航空',
  TR: 'スクート', TW: 'ティーウェイ航空', UO: '香港エクスプレス', VJ: 'ベトジェットエア', VN: 'ベトナム航空', YP: 'エアプレミア', ZE: 'イースター航空', ZH: '深圳航空',
};
const ZH: Record<string, string> = {
  '5J': '宿霧太平洋航空', '7C': '濟州航空', '9C': '春秋航空', AK: '亞洲航空', BR: '長榮航空', BX: '釜山航空', CA: '中國國際航空', CI: '中華航空', CX: '國泰航空', CZ: '中國南方航空',
  FM: '上海航空', HO: '吉祥航空', HU: '海南航空', HX: '香港航空', IT: '台灣虎航', JL: '日本航空', JQ: '捷星航空', JX: '星宇航空', KE: '大韓航空', LJ: '真航空',
  MF: '廈門航空', MH: '馬來西亞航空', MM: '樂桃航空', MU: '中國東方航空', NH: '全日空', OZ: '韓亞航空', PR: '菲律賓航空', RS: '首爾航空', SC: '山東航空', SQ: '新加坡航空',
  TG: '泰國航空', TR: '酷航', TW: '德威航空', UO: '香港快運', VJ: '越捷航空', VN: '越南航空', ZE: '易斯達航空', ZH: '深圳航空',
};

const OWN: Record<KLang, Record<string, string>> = { en: EN, ja: JA, zh: ZH };
export const airlineName = (code: string, lang: KLang) => OWN[lang][code] ?? EN[code] ?? code;
