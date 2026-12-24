// Starting list for packing.

import { newId } from '@/lib/trips/clean';
import type { PackingItem } from '@/lib/trips/types';

// Plug shape and voltage differ from Korea (C/F, 220 V) in these countries.
// https://www.iec.ch/world-plugs
const PLUGS: Record<string, string> = {
  JP: '일본용 어댑터 (A타입, 100V)',
  TW: '대만용 어댑터 (A·B타입, 110V)',
  US: '미국용 어댑터 (A·B타입, 120V)',
  CA: '캐나다용 어댑터 (A·B타입, 120V)',
  MX: '멕시코용 어댑터 (A·B타입, 127V)',
  PH: '필리핀용 어댑터 (A·B타입, 220V)',
  HK: '홍콩용 어댑터 (G타입, 3구)',
  SG: '싱가포르용 어댑터 (G타입, 3구)',
  MY: '말레이시아용 어댑터 (G타입, 3구)',
  GB: '영국용 어댑터 (G타입, 3구)',
  AE: '아랍에미리트용 어댑터 (G타입, 3구)',
  AU: '호주용 어댑터 (I타입)',
  NZ: '뉴질랜드용 어댑터 (I타입)',
  CN: '중국용 어댑터 (A·I타입)',
  CH: '스위스용 어댑터 (J타입)',
  IT: '이탈리아용 어댑터 (L타입 콘센트가 많아요)',
};

// These run on 100 to 127 V, where a Korean 220 V hair dryer hardly works.
const LOW_VOLTAGE = new Set(['JP', 'TW', 'US', 'CA', 'MX']);

const BASE: [category: string, labels: string[]][] = [
  ['필수', ['여권 (유효기간 6개월 이상)', '항공권·e-티켓', '해외에서 쓸 카드와 현금', '여행자 보험 가입 확인']],
  ['의류', ['속옷·양말 (여행 일수만큼)', '갈아입을 상의·하의', '걸칠 겉옷', '편한 운동화']],
  ['전자기기', ['휴대폰 eSIM·로밍 준비', '보조배터리 (부치는 짐 말고 기내로)', '충전기와 케이블']],
  ['세면', ['칫솔·치약', '샴푸·바디워시', '자외선 차단제']],
  ['기타', ['상비약 (해열제·소화제·밴드)', '접이식 우산']],
];

export function startingList(countryCode: string): PackingItem[] {
  const extra = [
    PLUGS[countryCode],
    LOW_VOLTAGE.has(countryCode) ? '드라이어·고데기는 프리볼트인지 확인' : '',
  ].filter(Boolean);
  return BASE.flatMap(([category, labels]) =>
    [...labels, ...(category === '전자기기' ? extra : [])].map(label => ({ id: newId(), label, category, checked: false })));
}
