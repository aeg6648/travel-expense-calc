// City-level destinations used by live price lookups (MyRealTrip),
// programmatic SEO landing pages and the budget simulator.
// What a city costs is measured, not kept here: see lib/model.ts.

export interface City {
  slug: string;
  nameKR: string;
  nameEn: string;
  countryCode: string;
  iata: string;        // destination airport for ICN round trips
  keyword: string;     // MyRealTrip search keyword
  lat: number;
  lon: number;
  popular?: boolean;   // gets the extra programmatic pages (2인, 세부 기간)
}

export const CITIES: City[] = [
  // 일본
  { slug: 'tokyo', nameKR: '도쿄', nameEn: 'Tokyo', countryCode: 'JP', iata: 'NRT', keyword: '도쿄', lat: 35.68, lon: 139.76, popular: true },
  { slug: 'osaka', nameKR: '오사카', nameEn: 'Osaka', countryCode: 'JP', iata: 'KIX', keyword: '오사카', lat: 34.69, lon: 135.5, popular: true },
  { slug: 'kyoto', nameKR: '교토', nameEn: 'Kyoto', countryCode: 'JP', iata: 'KIX', keyword: '교토', lat: 35.01, lon: 135.77, popular: true },
  { slug: 'fukuoka', nameKR: '후쿠오카', nameEn: 'Fukuoka', countryCode: 'JP', iata: 'FUK', keyword: '후쿠오카', lat: 33.59, lon: 130.4, popular: true },
  { slug: 'sapporo', nameKR: '삿포로', nameEn: 'Sapporo', countryCode: 'JP', iata: 'CTS', keyword: '삿포로', lat: 43.06, lon: 141.35, popular: true },
  { slug: 'okinawa', nameKR: '오키나와', nameEn: 'Okinawa', countryCode: 'JP', iata: 'OKA', keyword: '오키나와', lat: 26.21, lon: 127.68, popular: true },
  // 태국
  { slug: 'bangkok', nameKR: '방콕', nameEn: 'Bangkok', countryCode: 'TH', iata: 'BKK', keyword: '방콕', lat: 13.75, lon: 100.5, popular: true },
  { slug: 'phuket', nameKR: '푸켓', nameEn: 'Phuket', countryCode: 'TH', iata: 'HKT', keyword: '푸켓', lat: 7.88, lon: 98.39, popular: true },
  { slug: 'chiangmai', nameKR: '치앙마이', nameEn: 'Chiang Mai', countryCode: 'TH', iata: 'CNX', keyword: '치앙마이', lat: 18.79, lon: 98.99, popular: true },
  { slug: 'pattaya', nameKR: '파타야', nameEn: 'Pattaya', countryCode: 'TH', iata: 'BKK', keyword: '파타야', lat: 12.93, lon: 100.88 },
  // 베트남
  { slug: 'danang', nameKR: '다낭', nameEn: 'Da Nang', countryCode: 'VN', iata: 'DAD', keyword: '다낭', lat: 16.05, lon: 108.22, popular: true },
  { slug: 'hanoi', nameKR: '하노이', nameEn: 'Hanoi', countryCode: 'VN', iata: 'HAN', keyword: '하노이', lat: 21.03, lon: 105.85, popular: true },
  { slug: 'hochiminh', nameKR: '호치민', nameEn: 'Ho Chi Minh City', countryCode: 'VN', iata: 'SGN', keyword: '호치민', lat: 10.82, lon: 106.63, popular: true },
  { slug: 'nhatrang', nameKR: '나트랑', nameEn: 'Nha Trang', countryCode: 'VN', iata: 'CXR', keyword: '나트랑', lat: 12.24, lon: 109.19, popular: true },
  { slug: 'phuquoc', nameKR: '푸꾸옥', nameEn: 'Phu Quoc', countryCode: 'VN', iata: 'PQC', keyword: '푸꾸옥', lat: 10.29, lon: 103.98, popular: true },
  // 대만
  { slug: 'taipei', nameKR: '타이베이', nameEn: 'Taipei', countryCode: 'TW', iata: 'TPE', keyword: '타이베이', lat: 25.03, lon: 121.56, popular: true },
  { slug: 'kaohsiung', nameKR: '가오슝', nameEn: 'Kaohsiung', countryCode: 'TW', iata: 'KHH', keyword: '가오슝', lat: 22.63, lon: 120.3 },
  // 싱가포르·홍콩
  { slug: 'singapore', nameKR: '싱가포르', nameEn: 'Singapore', countryCode: 'SG', iata: 'SIN', keyword: '싱가포르', lat: 1.35, lon: 103.82, popular: true },
  { slug: 'hongkong', nameKR: '홍콩', nameEn: 'Hong Kong', countryCode: 'HK', iata: 'HKG', keyword: '홍콩', lat: 22.32, lon: 114.17, popular: true },
  // 필리핀
  { slug: 'cebu', nameKR: '세부', nameEn: 'Cebu', countryCode: 'PH', iata: 'CEB', keyword: '세부', lat: 10.32, lon: 123.89, popular: true },
  { slug: 'boracay', nameKR: '보라카이', nameEn: 'Boracay', countryCode: 'PH', iata: 'KLO', keyword: '보라카이', lat: 11.97, lon: 121.92 },
  { slug: 'manila', nameKR: '마닐라', nameEn: 'Manila', countryCode: 'PH', iata: 'MNL', keyword: '마닐라', lat: 14.6, lon: 120.98 },
  // 인도네시아
  { slug: 'bali', nameKR: '발리', nameEn: 'Bali', countryCode: 'ID', iata: 'DPS', keyword: '발리', lat: -8.65, lon: 115.22, popular: true },
  // 말레이시아
  { slug: 'kualalumpur', nameKR: '쿠알라룸푸르', nameEn: 'Kuala Lumpur', countryCode: 'MY', iata: 'KUL', keyword: '쿠알라룸푸르', lat: 3.14, lon: 101.69 },
  { slug: 'kotakinabalu', nameKR: '코타키나발루', nameEn: 'Kota Kinabalu', countryCode: 'MY', iata: 'BKI', keyword: '코타키나발루', lat: 5.98, lon: 116.07, popular: true },
  // 중국·몽골
  { slug: 'shanghai', nameKR: '상하이', nameEn: 'Shanghai', countryCode: 'CN', iata: 'PVG', keyword: '상하이', lat: 31.23, lon: 121.47, popular: true },
  { slug: 'beijing', nameKR: '베이징', nameEn: 'Beijing', countryCode: 'CN', iata: 'PEK', keyword: '베이징', lat: 39.9, lon: 116.41 },
  { slug: 'qingdao', nameKR: '칭다오', nameEn: 'Qingdao', countryCode: 'CN', iata: 'TAO', keyword: '칭다오', lat: 36.07, lon: 120.38 },
  { slug: 'zhangjiajie', nameKR: '장자제', nameEn: 'Zhangjiajie', countryCode: 'CN', iata: 'DYG', keyword: '장가계', lat: 29.12, lon: 110.48 },
  { slug: 'ulaanbaatar', nameKR: '울란바토르', nameEn: 'Ulaanbaatar', countryCode: 'MN', iata: 'UBN', keyword: '울란바토르', lat: 47.89, lon: 106.91 },
  // 남아시아
  { slug: 'delhi', nameKR: '델리', nameEn: 'Delhi', countryCode: 'IN', iata: 'DEL', keyword: '델리', lat: 28.61, lon: 77.21 },
  { slug: 'kathmandu', nameKR: '카트만두', nameEn: 'Kathmandu', countryCode: 'NP', iata: 'KTM', keyword: '카트만두', lat: 27.72, lon: 85.32 },
  // 미주·괌·사이판·하와이
  { slug: 'guam', nameKR: '괌', nameEn: 'Guam', countryCode: 'US', iata: 'GUM', keyword: '괌', lat: 13.44, lon: 144.79, popular: true },
  { slug: 'saipan', nameKR: '사이판', nameEn: 'Saipan', countryCode: 'US', iata: 'SPN', keyword: '사이판', lat: 15.18, lon: 145.75 },
  { slug: 'hawaii', nameKR: '하와이', nameEn: 'Honolulu', countryCode: 'US', iata: 'HNL', keyword: '하와이', lat: 21.31, lon: -157.86, popular: true },
  { slug: 'newyork', nameKR: '뉴욕', nameEn: 'New York', countryCode: 'US', iata: 'JFK', keyword: '뉴욕', lat: 40.71, lon: -74.01, popular: true },
  { slug: 'losangeles', nameKR: 'LA', nameEn: 'Los Angeles', countryCode: 'US', iata: 'LAX', keyword: '로스앤젤레스', lat: 34.05, lon: -118.24 },
  { slug: 'lasvegas', nameKR: '라스베이거스', nameEn: 'Las Vegas', countryCode: 'US', iata: 'LAS', keyword: '라스베이거스', lat: 36.17, lon: -115.14 },
  { slug: 'sanfrancisco', nameKR: '샌프란시스코', nameEn: 'San Francisco', countryCode: 'US', iata: 'SFO', keyword: '샌프란시스코', lat: 37.77, lon: -122.42 },
  { slug: 'vancouver', nameKR: '밴쿠버', nameEn: 'Vancouver', countryCode: 'CA', iata: 'YVR', keyword: '밴쿠버', lat: 49.28, lon: -123.12 },
  { slug: 'toronto', nameKR: '토론토', nameEn: 'Toronto', countryCode: 'CA', iata: 'YYZ', keyword: '토론토', lat: 43.65, lon: -79.38 },
  { slug: 'cancun', nameKR: '칸쿤', nameEn: 'Cancun', countryCode: 'MX', iata: 'CUN', keyword: '칸쿤', lat: 21.16, lon: -86.85 },
  // 오세아니아
  { slug: 'sydney', nameKR: '시드니', nameEn: 'Sydney', countryCode: 'AU', iata: 'SYD', keyword: '시드니', lat: -33.87, lon: 151.21, popular: true },
  { slug: 'melbourne', nameKR: '멜버른', nameEn: 'Melbourne', countryCode: 'AU', iata: 'MEL', keyword: '멜버른', lat: -37.81, lon: 144.96 },
  { slug: 'goldcoast', nameKR: '골드코스트', nameEn: 'Gold Coast', countryCode: 'AU', iata: 'BNE', keyword: '골드코스트', lat: -28.02, lon: 153.4 },
  { slug: 'auckland', nameKR: '오클랜드', nameEn: 'Auckland', countryCode: 'NZ', iata: 'AKL', keyword: '오클랜드', lat: -36.85, lon: 174.76 },
  { slug: 'queenstown', nameKR: '퀸스타운', nameEn: 'Queenstown', countryCode: 'NZ', iata: 'ZQN', keyword: '퀸스타운', lat: -45.03, lon: 168.66 },
  // 유럽
  { slug: 'paris', nameKR: '파리', nameEn: 'Paris', countryCode: 'FR', iata: 'CDG', keyword: '파리', lat: 48.86, lon: 2.35, popular: true },
  { slug: 'nice', nameKR: '니스', nameEn: 'Nice', countryCode: 'FR', iata: 'NCE', keyword: '니스', lat: 43.7, lon: 7.27 },
  { slug: 'london', nameKR: '런던', nameEn: 'London', countryCode: 'GB', iata: 'LHR', keyword: '런던', lat: 51.51, lon: -0.13, popular: true },
  { slug: 'rome', nameKR: '로마', nameEn: 'Rome', countryCode: 'IT', iata: 'FCO', keyword: '로마', lat: 41.9, lon: 12.5, popular: true },
  { slug: 'venice', nameKR: '베네치아', nameEn: 'Venice', countryCode: 'IT', iata: 'VCE', keyword: '베네치아', lat: 45.44, lon: 12.32 },
  { slug: 'milan', nameKR: '밀라노', nameEn: 'Milan', countryCode: 'IT', iata: 'MXP', keyword: '밀라노', lat: 45.46, lon: 9.19 },
  { slug: 'barcelona', nameKR: '바르셀로나', nameEn: 'Barcelona', countryCode: 'ES', iata: 'BCN', keyword: '바르셀로나', lat: 41.39, lon: 2.17, popular: true },
  { slug: 'madrid', nameKR: '마드리드', nameEn: 'Madrid', countryCode: 'ES', iata: 'MAD', keyword: '마드리드', lat: 40.42, lon: -3.7 },
  { slug: 'istanbul', nameKR: '이스탄불', nameEn: 'Istanbul', countryCode: 'TR', iata: 'IST', keyword: '이스탄불', lat: 41.01, lon: 28.98, popular: true },
  { slug: 'berlin', nameKR: '베를린', nameEn: 'Berlin', countryCode: 'DE', iata: 'BER', keyword: '베를린', lat: 52.52, lon: 13.4 },
  { slug: 'munich', nameKR: '뮌헨', nameEn: 'Munich', countryCode: 'DE', iata: 'MUC', keyword: '뮌헨', lat: 48.14, lon: 11.58 },
  { slug: 'frankfurt', nameKR: '프랑크푸르트', nameEn: 'Frankfurt', countryCode: 'DE', iata: 'FRA', keyword: '프랑크푸르트', lat: 50.11, lon: 8.68 },
  { slug: 'zurich', nameKR: '취리히', nameEn: 'Zurich', countryCode: 'CH', iata: 'ZRH', keyword: '취리히', lat: 47.37, lon: 8.54 },
  { slug: 'interlaken', nameKR: '인터라켄', nameEn: 'Interlaken', countryCode: 'CH', iata: 'ZRH', keyword: '인터라켄', lat: 46.69, lon: 7.86, popular: true },
  { slug: 'prague', nameKR: '프라하', nameEn: 'Prague', countryCode: 'CZ', iata: 'PRG', keyword: '프라하', lat: 50.08, lon: 14.44, popular: true },
  { slug: 'athens', nameKR: '아테네', nameEn: 'Athens', countryCode: 'GR', iata: 'ATH', keyword: '아테네', lat: 37.98, lon: 23.73 },
  { slug: 'santorini', nameKR: '산토리니', nameEn: 'Santorini', countryCode: 'GR', iata: 'JTR', keyword: '산토리니', lat: 36.39, lon: 25.46 },
  { slug: 'amsterdam', nameKR: '암스테르담', nameEn: 'Amsterdam', countryCode: 'NL', iata: 'AMS', keyword: '암스테르담', lat: 52.37, lon: 4.9 },
  { slug: 'dubrovnik', nameKR: '두브로브니크', nameEn: 'Dubrovnik', countryCode: 'HR', iata: 'DBV', keyword: '두브로브니크', lat: 42.65, lon: 18.09 },
  { slug: 'zagreb', nameKR: '자그레브', nameEn: 'Zagreb', countryCode: 'HR', iata: 'ZAG', keyword: '자그레브', lat: 45.81, lon: 15.98 },
  // 중동·아프리카
  { slug: 'dubai', nameKR: '두바이', nameEn: 'Dubai', countryCode: 'AE', iata: 'DXB', keyword: '두바이', lat: 25.2, lon: 55.27, popular: true },
  { slug: 'cairo', nameKR: '카이로', nameEn: 'Cairo', countryCode: 'EG', iata: 'CAI', keyword: '카이로', lat: 30.04, lon: 31.24 },
  { slug: 'marrakech', nameKR: '마라케시', nameEn: 'Marrakech', countryCode: 'MA', iata: 'RAK', keyword: '마라케시', lat: 31.63, lon: -7.99 },
];

const BY_SLUG = new Map(CITIES.map(c => [c.slug, c]));

export function getCity(slug: string | null | undefined): City | undefined {
  if (!slug) return undefined;
  return BY_SLUG.get(slug.toLowerCase());
}

export function citiesOfCountry(code: string): City[] {
  return CITIES.filter(c => c.countryCode === code);
}

/** Islands of the US with prices and weather of their own, and their area in data/ground.json. */
export const ISLANDS: Record<string, string | undefined> = { hawaii: 'US-HI', guam: 'US-GU', saipan: 'US-MP' };

/** The cities that stand for a country when none is chosen. */
export function mainCities(code: string): City[] {
  return citiesOfCountry(code).filter(c => !ISLANDS[c.slug]);
}

/** Main city used when only a country is known (first listed). */
export function primaryCity(code: string): City | undefined {
  return CITIES.find(c => c.countryCode === code);
}
