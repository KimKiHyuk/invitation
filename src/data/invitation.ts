// 미래컨벤션웨딩홀 · Naver Place 13336897
const latitude = 37.8605717
const longitude = 127.7328071

export const invitationData = {
  seo: {
    url: 'https://kimkihyuk.github.io/invitation/',
    title: '기혁 ♥ 은경 결혼합니다',
    description:
      '2026년 12월 19일 토요일 오후 12시 30분, 춘천 미래컨벤션웨딩홀 1층 빌라드엠홀.',
  },
  hero: {
    eyebrow: "We're Getting Married",
    dateStamp: '2026.12.19 SAT',
    names: ['김기혁', '이은경'],
    summary: ['2026년 12월 19일 토요일 오후 12시 30분', '춘천 미래컨벤션웨딩홀 · 1층 빌라드엠홀'],
    actions: [{ label: '길찾기', href: '#location', kind: 'primary' }],
  },
  invitation: {
    kicker: 'Invitation',
    title: '초대합니다',
    lines: [
      '늘 한결같은 사람과',
      '평생을 함께 하고자 합니다.',
      '저희의 새로운 시작을',
      '함께해 주시면 감사하겠습니다.',
    ],
  },
  couple: {
    title: '신랑 신부',
    groom: {
      role: '신랑',
      name: '김기혁',
      parents: '김안걸 · 남의숙의 아들',
    },
    bride: {
      role: '신부',
      name: '이은경',
      parents: '이성우 · 이순인의 딸',
    },
  },
  weddingInfo: {
    title: '예식일',
    dateValue: '2026년 12월 19일 토요일 오후 12시 30분',
    eventDateTime: '2026-12-19T12:30:00+09:00',
    calendarMonthLabel: 'December 2026',
    venueName: '미래컨벤션웨딩홀',
    venueHall: '1층 빌라드엠홀',
    address: '강원특별자치도 춘천시 퇴계로 118 미래컨벤션웨딩홀',
  },
  gallery: {
    title: '갤러리',
    message: ['사진을 준비하고 있습니다.'],
    items: [] as Array<{ src: string; alt: string }>,
  },
  venue: {
    title: '오시는 길',
    name: '미래컨벤션웨딩홀',
    hall: '1층 빌라드엠홀',
    address: '강원특별자치도 춘천시 퇴계로 118 미래컨벤션웨딩홀',
    latitude,
    longitude,
    mapPreviewSrc: '/images/naver-map-preview.avif',
    links: [
      {
        label: '카카오맵',
        tone: 'kakao',
        description: '현재 위치 기준 길찾기',
        href: `https://map.kakao.com/link/to/%EB%AF%B8%EB%9E%98%EC%BB%A8%EB%B2%A4%EC%85%98%EC%9B%A8%EB%94%A9%ED%99%80,${latitude},${longitude}`,
      },
      {
        label: '네이버맵',
        tone: 'naver',
        description: '내비게이션 바로 실행',
        href: 'https://naver.me/xHgpQQ2i',
        appHref:
          `nmap://navigation?dlat=${latitude}&dlng=${longitude}&dname=%EB%AF%B8%EB%9E%98%EC%BB%A8%EB%B2%A4%EC%85%98%EC%9B%A8%EB%94%A9%ED%99%80&appname={APP_URL}`,
        androidIntentHref:
          `intent://navigation?dlat=${latitude}&dlng=${longitude}&dname=%EB%AF%B8%EB%9E%98%EC%BB%A8%EB%B2%A4%EC%85%98%EC%9B%A8%EB%94%A9%ED%99%80&appname={APP_URL}#Intent;scheme=nmap;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.nhn.android.nmap;end`,
      },
      {
        label: '티맵',
        tone: 'tmap',
        description: '차량 길안내 바로 실행',
        href: `https://www.tmap.co.kr/tmap2/mobile/route.jsp?name=%EB%AF%B8%EB%9E%98%EC%BB%A8%EB%B2%A4%EC%85%98%EC%9B%A8%EB%94%A9%ED%99%80&lon=${longitude}&lat=${latitude}`,
        appHref:
          `tmap://route?goalname=%EB%AF%B8%EB%9E%98%EC%BB%A8%EB%B2%A4%EC%85%98%EC%9B%A8%EB%94%A9%ED%99%80&goalx=${longitude}&goaly=${latitude}`,
        androidIntentHref:
          `intent://route?goalname=%EB%AF%B8%EB%9E%98%EC%BB%A8%EB%B2%A4%EC%85%98%EC%9B%A8%EB%94%A9%ED%99%80&goalx=${longitude}&goaly=${latitude}#Intent;scheme=tmap;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.skt.tmap.ku;end`,
      },
    ],
    directions: [
      {
        title: '주차',
        details: ['미래컨벤션웨딩홀 주차장을 이용하실 수 있습니다.'],
      },
      {
        title: '전철·기차',
        details: [
          '경춘선 · ITX-청춘',
          '남춘천역 2번 출구 · 도보 약 15분',
        ],
      },
    ],
  },
  gift: {
    enabled: true,
    title: '마음 전하실 곳',
    description: '멀리서도 전해주시는 따뜻한 마음을 감사히 간직하겠습니다.',
    accounts: [
      {
        id: 'groom-self',
        side: 'groom',
        label: '신랑',
        name: '김기혁',
        bank: '토스뱅크',
        accountNumber: '1000-2578-6219',
        holder: '김기혁',
        copyValue: '토스뱅크 1000-2578-6219 김기혁',
      },
      {
        id: 'groom-father',
        side: 'groom',
        label: '신랑 아버지',
        name: '김안걸',
        bank: '국민은행',
        accountNumber: '913501-01-221952',
        holder: '김안걸',
        copyValue: '국민은행 913501-01-221952 김안걸',
      },
      {
        id: 'groom-mother',
        side: 'groom',
        label: '신랑 어머니',
        name: '남의숙',
        bank: '신한은행',
        accountNumber: '110 279 186113',
        holder: '남의숙',
        copyValue: '신한은행 110 279 186113 남의숙',
      },
      {
        id: 'bride-self',
        side: 'bride',
        label: '신부',
        name: '이은경',
        bank: '신한은행',
        accountNumber: '110-455-761162',
        holder: '이은경',
        copyValue: '신한은행 110-455-761162 이은경',
      },
      {
        id: 'bride-father',
        side: 'bride',
        label: '신부 아버지',
        name: '이성우',
        bank: '신한은행',
        accountNumber: '110 485 988347',
        holder: '이성우',
        copyValue: '신한은행 110 485 988347 이성우',
      },
      {
        id: 'bride-mother',
        side: 'bride',
        label: '신부 어머니',
        name: '이순인',
        bank: '농협',
        accountNumber: '301812-51-035871',
        holder: '이순인',
        copyValue: '농협 301812-51-035871 이순인',
      },
    ],
  },
  rsvp: {
    title: '참석 의사 전달',
    description: '참석 의사 전달 링크는 곧 정리해 안내드리겠습니다.',
    ctaLabel: '추후 안내 예정',
    formHref: '',
    note: '궁금하신 사항은 신랑 신부에게 편하게 연락 부탁드립니다.',
  },
  share: {
    title: '기혁 ♥ 은경 결혼합니다',
    kakaoLabel: '카카오톡으로 공유하기',
  },
  footer: {
    signature: '김기혁 · 이은경 드림',
  },
} as const
