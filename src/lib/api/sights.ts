// Korean names of well-known sights and the name OpenStreetMap knows them by.
// The free map search reads local and English names only, so "오사카성" finds
// nothing there while "大阪城" does. Names only: no prices, hours or ratings.
//
// One line per city: country, city (as in lib/destinations or the plain
// Korean name), then "한국어 이름|다른 표기=local name" separated by ";".

const LINES: [country: string, city: string, names: string][] = [
  ['JP', '도쿄', '도쿄타워=東京タワー;스카이트리|도쿄 스카이트리=東京スカイツリー;센소지|센소사=浅草寺;아사쿠사=浅草;시부야 스크램블 교차로|시부야 스크램블|시부야 교차로=渋谷スクランブル交差点;시부야 스카이=渋谷スカイ;메이지 신궁=明治神宮;다케시타 거리|다케시타도리|하라주쿠=竹下通り;신주쿠 교엔=新宿御苑;도쿄도청 전망대|도쿄도청=東京都庁;긴자=銀座;아키하바라=秋葉原;우에노 공원=上野恩賜公園;아메요코 시장|아메요코=アメ横商店街;츠키지 시장|쓰키지 시장|츠키지 장외시장=築地場外市場;도요스 시장=豊洲市場;오다이바=お台場;도쿄 디즈니랜드|디즈니랜드=東京ディズニーランド;도쿄 디즈니씨|디즈니씨=東京ディズニーシー;지브리 미술관=三鷹の森ジブリ美術館;팀랩 플래닛=teamLab Planets TOKYO;팀랩 보더리스=チームラボボーダレス;롯폰기 힐즈=六本木ヒルズ;도쿄역=東京駅;하네다 공항|하네다공항=羽田空港;나리타 공항|나리타공항=成田国際空港'],
  ['JP', '오사카', '오사카성=大阪城;도톤보리|도톤보리 글리코상=道頓堀;구로몬 시장=黒門市場;유니버설 스튜디오 재팬|유니버셜 스튜디오 재팬|유니버설 스튜디오|유니버셜 스튜디오|USJ=ユニバーサル・スタジオ・ジャパン;가이유칸|해유관=海遊館;우메다 스카이빌딩|우메다 공중정원|공중정원 전망대=梅田スカイビル;신세카이=新世界;츠텐카쿠|쓰텐카쿠|통천각=通天閣;아베노 하루카스|하루카스 300=あべのハルカス;신사이바시|신사이바시스지=心斎橋筋商店街;난바=なんば;시텐노지|사천왕사=四天王寺;스미요시 타이샤|스미요시 대사=住吉大社;오사카역=大阪駅;간사이 공항|간사이공항=関西国際空港'],
  ['JP', '교토', '기요미즈데라|청수사=清水寺;금각사|킨카쿠지|긴카쿠지 금각사=金閣寺;은각사|긴카쿠지=銀閣寺;후시미 이나리|후시미 이나리 신사|후시미 이나리 타이샤|여우신사=伏見稲荷大社;아라시야마 대나무숲|치쿠린=竹林の小径;아라시야마=嵐山;도게츠교|도게쓰교=渡月橋;니조성=二条城;니시키 시장=錦市場;기온=祇園;야사카 신사=八坂神社;철학의 길=哲学の道;료안지=龍安寺;교토역=京都駅'],
  ['JP', '나라', '나라 공원|나라 사슴공원|나라 사슴 공원=奈良公園;도다이지|동대사=東大寺;가스가 타이샤|가스가 대사=春日大社'],
  ['JP', '후쿠오카', '다자이후 텐만구|다자이후=太宰府天満宮;캐널시티|캐널시티 하카타=キャナルシティ博多;오호리 공원=大濠公園;나카스 야타이|나카스 포장마차|나카스=中洲;후쿠오카 타워=福岡タワー;텐진 지하상가=天神地下街;구시다 신사=櫛田神社;모모치 해변|모모치 해변공원=シーサイドももち海浜公園;하카타역=博多駅;후쿠오카 공항|후쿠오카공항=福岡空港'],
  ['JP', '삿포로', '오도리 공원=大通公園;삿포로 맥주 박물관=サッポロビール博物館;스스키노=すすきの;삿포로 TV타워|삿포로 티비타워=さっぽろテレビ塔;오타루 운하=小樽運河;모이와산|모이와야마=藻岩山;니조 시장=二条市場;시로이 코이비토 파크=白い恋人パーク;조잔케이 온천|조잔케이=定山渓温泉;신치토세 공항|신치토세공항=新千歳空港'],
  ['JP', '오키나와', '츄라우미 수족관|추라우미 수족관=沖縄美ら海水族館;국제거리=国際通り;슈리성=首里城;만좌모=万座毛;아메리칸 빌리지=美浜アメリカンビレッジ;코우리 대교|고우리 대교|코우리섬=古宇利大橋;나하 공항|나하공항=那覇空港'],
  ['TH', '방콕', '방콕 왕궁|왕궁=Grand Palace;왓 프라깨우|에메랄드 사원=Wat Phra Kaew;왓 포|왓포=Wat Pho;왓 아룬|왓아룬|새벽사원=Wat Arun;카오산 로드|카오산로드=Khaosan Road;아이콘시암=ICONSIAM;짜뚜짝 시장|짜뚜짝 주말시장=Chatuchak Weekend Market;시암 파라곤=Siam Paragon;룸피니 공원=Lumphini Park;아시아티크=Asiatique The Riverfront;짐 톰슨의 집=Jim Thompson House;담넌사두억 수상시장=Damnoen Saduak Floating Market;아유타야=Ayutthaya Historical Park;수완나품 공항|수완나품공항=Suvarnabhumi Airport'],
  ['TH', '푸켓', '빠통 비치|파통 비치=Patong Beach;피피섬=Ko Phi Phi Don;카타 비치=Kata Beach;카론 비치=Karon Beach;빅 부다=Big Buddha Phuket;방라 로드=Bangla Road;푸켓 올드타운=Phuket Old Town'],
  ['TH', '치앙마이', '도이수텝|왓 프라탓 도이수텝=Wat Phra That Doi Suthep;타패 문|타패게이트=Tha Phae Gate;왓 체디루앙=Wat Chedi Luang;님만해민=Nimmanhaemin Road'],
  ['VN', '다낭', '미케 비치|미케비치=Bãi biển Mỹ Khê;바나힐|바나 힐|바나힐스=Bà Nà Hills;용다리=Cầu Rồng;한시장|한 시장=Chợ Hàn;오행산|마블 마운틴=Ngũ Hành Sơn;린응사|영응사=Chùa Linh Ứng;다낭 대성당|핑크 성당=Nhà thờ Chính tòa Đà Nẵng'],
  ['VN', '호이안', '호이안 올드타운|호이안 구시가지=Phố cổ Hội An;안방 비치|안방비치=Bãi biển An Bàng;내원교|일본교=Chùa Cầu'],
  ['VN', '하노이', '호안끼엠 호수|호안끼엠=Hồ Hoàn Kiếm;하노이 오페라하우스=Nhà hát Lớn Hà Nội;호치민 묘소|호찌민 묘소=Lăng Chủ tịch Hồ Chí Minh;문묘=Văn Miếu;동쑤언 시장=Chợ Đồng Xuân;하롱베이=Vịnh Hạ Long;성 요셉 성당=Nhà thờ Lớn Hà Nội'],
  ['VN', '호치민', '벤탄 시장=Chợ Bến Thành;노트르담 성당|사이공 대성당=Nhà thờ Đức Bà;사이공 중앙우체국|중앙우체국=Bưu điện Trung tâm Sài Gòn;전쟁박물관|전쟁 증적 박물관=Bảo tàng Chứng tích Chiến tranh;통일궁|독립궁=Dinh Độc Lập;부이비엔 거리|부이비엔=Bùi Viện;구찌터널|구찌 터널=Địa đạo Củ Chi'],
  ['VN', '나트랑', '빈원더스 나트랑|빈펄랜드=VinWonders Nha Trang;포나가르 탑|포나가르=Tháp Bà Ponagar;롱선사=Chùa Long Sơn;담시장|담 시장=Chợ Đầm;나트랑 대성당=Nhà thờ Núi'],
  ['VN', '푸꾸옥', '사오 비치|사오비치=Bãi Sao;빈원더스 푸꾸옥=VinWonders Phú Quốc;그랜드월드|그랜드 월드=Grand World Phú Quốc;혼똔섬|혼톤섬=Hòn Thơm'],
  ['TW', '타이베이', '타이베이 101|타이페이 101=台北101;스린 야시장=士林夜市;지우펀|지우펀 마을=九份老街;중정기념당=中正紀念堂;용산사|룽산쓰=龍山寺;시먼딩=西門町;라오허제 야시장|라오허 야시장=饒河街觀光夜市;고궁박물원|국립고궁박물원=國立故宮博物院;단수이=淡水老街;예류 지질공원|예류=野柳地質公園;스펀=十分老街;융캉제=永康街;닝샤 야시장=寧夏夜市;샹산|코끼리산=象山;마오콩=貓空;베이터우 온천|신베이터우=北投溫泉;타오위안 공항|타오위안공항=臺灣桃園國際機場'],
  ['TW', '가오슝', '연지담|용호탑=蓮池潭;보얼예술특구=駁二藝術特區;리우허 야시장=六合夜市;불광산=佛光山;치진섬|치진=旗津'],
  ['SG', '싱가포르', '마리나베이샌즈|마리나 베이 샌즈=Marina Bay Sands;머라이언 파크|멀라이언 파크|머라이언=Merlion Park;가든스 바이 더 베이=Gardens by the Bay;센토사|센토사섬=Sentosa;유니버설 스튜디오 싱가포르|유니버설 스튜디오|유니버셜 스튜디오=Universal Studios Singapore;클락키=Clarke Quay;차이나타운=Chinatown;리틀 인디아=Little India;싱가포르 동물원=Singapore Zoo;나이트 사파리=Night Safari;보타닉 가든=Singapore Botanic Gardens;주얼 창이|쥬얼 창이=Jewel Changi Airport;창이공항|창이 공항=Singapore Changi Airport'],
  ['HK', '홍콩', '빅토리아 피크|피크=Victoria Peak;피크트램|피크 트램=Peak Tram;침사추이=Tsim Sha Tsui;스타의 거리=Avenue of Stars;레이디스 마켓|몽콕 야시장=Ladies\' Market;템플 스트리트 야시장=Temple Street Night Market;홍콩 디즈니랜드|디즈니랜드=Hong Kong Disneyland;옹핑 360=Ngong Ping 360;오션파크=Ocean Park Hong Kong;미드레벨 에스컬레이터=Central–Mid-Levels Escalator'],
  ['PH', '세부', '가와산 폭포|카와산 폭포=Kawasan Falls;산토니뇨 성당=Basilica Minore del Santo Niño;마젤란의 십자가|마젤란 십자가=Magellan\'s Cross;오슬롭=Oslob;막탄 슈라인=Mactan Shrine'],
  ['PH', '보라카이', '화이트비치|화이트 비치=White Beach;푸카 비치|푸카셸 비치=Puka Shell Beach;디몰=D\'Mall Boracay'],
  ['PH', '마닐라', '인트라무로스=Intramuros;리잘 공원=Rizal Park;산티아고 요새=Fort Santiago'],
  ['ID', '발리', '우붓 왕궁=Puri Saren Agung;우붓 원숭이 숲|몽키 포레스트|우붓 몽키 포레스트=Sacred Monkey Forest Sanctuary;울루와뚜 사원|울루와투 사원=Pura Luhur Uluwatu;따나롯 사원|타나롯 사원=Pura Tanah Lot;뜨갈랄랑|뜨갈랄랑 라이스 테라스=Tegallalang Rice Terrace;꾸따 비치|쿠타 비치=Kuta Beach;스미냑 비치=Seminyak Beach;누사 페니다=Nusa Penida;띠르따 엠풀=Pura Tirta Empul;짐바란 비치=Jimbaran Beach'],
  ['MY', '쿠알라룸푸르', '페트로나스 트윈타워|페트로나스 타워|트윈타워=Petronas Twin Towers;바투 동굴=Batu Caves;잘란 알로|잘란알로 야시장=Jalan Alor;메르데카 광장=Dataran Merdeka'],
  ['MY', '코타키나발루', '키나발루 산|키나발루산=Mount Kinabalu;탄중아루 비치|탄중아루=Tanjung Aru Beach;툰구 압둘 라만 해양공원=Tunku Abdul Rahman National Park'],
  ['CN', '상하이', '와이탄=外滩;동방명주=东方明珠;예원|위위안=豫园;신천지=新天地;상하이 디즈니랜드|디즈니랜드=上海迪士尼乐园;난징루|난징동루=南京路步行街;상하이 타워=上海中心大厦;상하이 임시정부=大韩民国临时政府旧址'],
  ['CN', '베이징', '자금성|고궁박물원=故宫;만리장성|팔달령 장성=八达岭长城;천안문|톈안먼=天安门;이화원=颐和园;천단공원|천단=天坛公园;왕푸징=王府井'],
  ['CN', '칭다오', '잔교=栈桥;칭다오 맥주 박물관=青岛啤酒博物馆;5.4 광장|54광장=五四广场;팔대관=八大关'],
  ['CN', '장자제', '장가계 국가삼림공원|장자제 국가삼림공원|장가계=张家界国家森林公园;천문산=天门山'],
  ['FR', '파리', '에펠탑=Tour Eiffel;루브르 박물관|루브르=Musée du Louvre;개선문=Arc de Triomphe;노트르담 대성당=Cathédrale Notre-Dame de Paris;오르세 미술관=Musée d\'Orsay;사크레쾨르 대성당|몽마르트르 언덕|몽마르뜨=Basilique du Sacré-Cœur;베르사유 궁전=Château de Versailles;샹젤리제|샹젤리제 거리=Avenue des Champs-Élysées;오랑주리 미술관=Musée de l\'Orangerie;몽생미셸=Mont-Saint-Michel'],
  ['GB', '런던', '빅벤=Big Ben;런던아이=London Eye;대영박물관|영국박물관=British Museum;버킹엄 궁전=Buckingham Palace;타워브리지|타워 브리지=Tower Bridge;웨스트민스터 사원=Westminster Abbey;내셔널 갤러리=National Gallery;노팅힐=Notting Hill;코벤트 가든=Covent Garden;하이드 파크=Hyde Park'],
  ['IT', '로마', '콜로세움=Colosseo;트레비 분수=Fontana di Trevi;판테온=Pantheon;바티칸 박물관=Musei Vaticani;성 베드로 대성당=Basilica di San Pietro;스페인 계단=Scalinata di Trinità dei Monti;포로 로마노=Foro Romano;산탄젤로 성|천사의 성=Castel Sant\'Angelo;나보나 광장=Piazza Navona'],
  ['IT', '피렌체', '피렌체 두오모|산타 마리아 델 피오레 대성당=Cattedrale di Santa Maria del Fiore;우피치 미술관=Galleria degli Uffizi;베키오 다리=Ponte Vecchio;미켈란젤로 광장=Piazzale Michelangelo'],
  ['IT', '베네치아', '산마르코 광장=Piazza San Marco;리알토 다리=Ponte di Rialto;부라노섬|부라노=Burano;탄식의 다리=Ponte dei Sospiri'],
  ['IT', '밀라노', '밀라노 두오모|밀라노 대성당=Duomo di Milano;비토리오 에마누엘레 2세 갤러리아=Galleria Vittorio Emanuele II;최후의 만찬=Santa Maria delle Grazie'],
  ['ES', '바르셀로나', '사그라다 파밀리아=Basílica de la Sagrada Família;구엘 공원|구엘공원=Park Güell;카사 바트요=Casa Batlló;카사 밀라=Casa Milà;보케리아 시장=Mercat de la Boqueria;람블라스 거리=La Rambla;캄프 누|캄노우=Camp Nou;고딕 지구=Barri Gòtic;몬세라트=Montserrat;바르셀로네타 해변=Platja de la Barceloneta'],
  ['ES', '마드리드', '프라도 미술관=Museo del Prado;마드리드 왕궁=Palacio Real de Madrid;솔 광장|푸에르타 델 솔=Puerta del Sol;레티로 공원=Parque del Retiro;마요르 광장=Plaza Mayor;레이나 소피아 미술관=Museo Nacional Centro de Arte Reina Sofía'],
  ['ES', '그라나다', '알함브라|알함브라 궁전=Alhambra'],
  ['TR', '이스탄불', '아야 소피아|아야소피아|성 소피아 성당=Ayasofya;블루 모스크=Sultan Ahmet Camii;톱카프 궁전|톱카피 궁전=Topkapı Sarayı;그랜드 바자르=Kapalıçarşı;갈라타 탑=Galata Kulesi;돌마바흐체 궁전=Dolmabahçe Sarayı;예레바탄 사라이|지하 저수지=Yerebatan Sarnıcı'],
  ['US', '뉴욕', '자유의 여신상=Statue of Liberty;타임스 스퀘어|타임스퀘어=Times Square;센트럴 파크|센트럴파크=Central Park;엠파이어 스테이트 빌딩=Empire State Building;브루클린 브리지|브루클린 다리=Brooklyn Bridge;메트로폴리탄 미술관=The Metropolitan Museum of Art;뉴욕 현대미술관|모마=Museum of Modern Art;하이라인 파크|하이라인=High Line;탑 오브 더 락=Top of the Rock'],
  ['US', 'LA', '산타모니카 피어|산타모니카 해변=Santa Monica Pier;할리우드 사인|할리우드 간판=Hollywood Sign;그리피스 천문대=Griffith Observatory;유니버설 스튜디오 할리우드|유니버설 스튜디오=Universal Studios Hollywood;디즈니랜드|디즈니랜드 파크=Disneyland Park;게티 센터=Getty Center'],
  ['US', '하와이', '와이키키 해변|와이키키=Waikiki Beach;다이아몬드 헤드|다이아몬드헤드=Diamond Head;하나우마 베이=Hanauma Bay;알라모아나 센터|알라모아나=Ala Moana Center;진주만=Pearl Harbor National Memorial;쿠알로아 랜치=Kualoa Ranch'],
  ['US', '괌', '투몬 비치|투몬 해변=Tumon Bay;사랑의 절벽=Two Lovers Point;괌 프리미어 아울렛=Guam Premier Outlets'],
  ['US', '샌프란시스코', '금문교|골든게이트 브리지=Golden Gate Bridge;피셔맨스 워프=Fisherman\'s Wharf;알카트라즈=Alcatraz Island;롬바드 거리=Lombard Street'],
  ['AU', '시드니', '시드니 오페라하우스|오페라하우스=Sydney Opera House;하버브리지|하버 브리지=Sydney Harbour Bridge;본다이 비치=Bondi Beach;달링하버=Darling Harbour;타롱가 동물원=Taronga Zoo;블루마운틴|세 자매봉=Three Sisters'],
  ['CZ', '프라하', '카를교|카렐교=Karlův most;프라하 성|프라하성=Pražský hrad;구시가지 광장=Staroměstské náměstí;천문시계|프라하 천문시계=Pražský orloj;비셰흐라드=Vyšehrad'],
  ['CH', '인터라켄', '융프라우|융프라우요흐=Jungfraujoch;하더쿨름=Harder Kulm;그린델발트=Grindelwald;라우터브루넨=Lauterbrunnen'],
  ['DE', '뮌헨', '마리엔 광장=Marienplatz;노이슈반슈타인 성=Schloss Neuschwanstein;호프브로이하우스=Hofbräuhaus'],
  ['DE', '베를린', '브란덴부르크 문=Brandenburger Tor;베를린 장벽|이스트사이드 갤러리=East Side Gallery;박물관 섬=Museumsinsel'],
  ['NL', '암스테르담', '안네 프랑크의 집=Anne Frank Huis;반 고흐 미술관=Van Gogh Museum;국립미술관|라이크스 미술관=Rijksmuseum;담 광장=Dam'],
  ['GR', '아테네', '아크로폴리스=Ακρόπολη;파르테논 신전=Παρθενώνας;플라카 지구|플라카=Πλάκα'],
  ['GR', '산토리니', '이아 마을|이아=Οία;피라 마을|피라=Φηρά'],
  ['HR', '두브로브니크', '두브로브니크 성벽=Dubrovačke gradske zidine;스르지산|스르지 산=Srđ'],
  ['AE', '두바이', '부르즈 할리파=Burj Khalifa;두바이 몰=The Dubai Mall;팜 주메이라=Palm Jumeirah;부르즈 알 아랍=Burj Al Arab'],
  ['EG', '카이로', '기자 피라미드|피라미드=Giza Necropolis;스핑크스=Great Sphinx of Giza;칸 엘 칼릴리=Khan el-Khalili'],
];

export interface Sight { ko: string; local: string; country: string; city: string }

/** Letters and digits only, so spaces and dots do not matter when comparing names. */
export const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

const INDEX: { key: string; sight: Sight }[] = LINES.flatMap(([country, city, names]) =>
  names.split(';').flatMap(entry => {
    const [ko, local] = entry.split('=');
    const all = ko.split('|');
    return all.map(n => ({ key: plain(n), sight: { ko: all[0], local, country, city } }));
  }));

/**
 * The sight a visitor means, in `country` when it is known. A beginning of a
 * name is enough from three letters on ("오사카" alone stays the city).
 */
export function findSight(text: string, country?: string): Sight | undefined {
  const k = plain(text);
  if (k.length < 2) return undefined;
  const list = country ? INDEX.filter(x => x.sight.country === country) : INDEX;
  // "오사카 도톤보리" names the city as well.
  const bare = (x: { sight: Sight }) => { const c = plain(x.sight.city); return k.startsWith(c) && k.length > c.length + 1 ? k.slice(c.length) : k; };
  return (list.find(x => x.key === k) ?? list.find(x => x.key === bare(x))
    ?? (k.length >= 3 && !INDEX.some(x => plain(x.sight.city) === k) ? list.find(x => x.key.startsWith(k)) : undefined))?.sight;
}
