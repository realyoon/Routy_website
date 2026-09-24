import type { AgeBandCode, AllergenCode, CountryCode, SkinTypeCode } from '@/i18n/types';

/**
 * 화면 뼈대를 확인하기 위한 임시 데이터다. 서버와 추천 엔진이 붙으면 전부 교체된다.
 *
 * 제품명·가격·후기 본문처럼 사람이 쓴 내용은 번역 대상이 아니라 데이터라서
 * messages/*.json 이 아니라 여기에 둔다. 화면에 보이는 라벨과 안내 문구는
 * 전부 messages 에서 읽는다.
 *
 * 피부타입·연령대·국가처럼 이미 번역 키가 있는 값은 문구 대신 코드로 들고 있고,
 * 화면에서 auth.signup.* 의 문구로 바꿔 쓴다.
 */

/** 제품 아이콘·프로필 원에 쓰는 파스텔. 실제 색은 tailwind.config.ts 의 pastel 토큰에 있다. */
export type PastelTone = 'blush' | 'mint' | 'sand' | 'lilac';

export interface RankedProduct {
  id: string;
  name: string;
  price: string;
  /** 가격 옆에 붙는 짧은 특징 한 줄 */
  feature: string;
  /** 재고가 있는 매장 수. 0 이면 품절로 표시한다. */
  storeCount: number;
  /** 썸네일이 없어 파스텔 배지로 대신하는 자리. 제품 성격에 맞는 색을 고른다. */
  tone: PastelTone;
}

export const RANKED_PRODUCTS: RankedProduct[] = [
  {
    id: 'light-sun-serum',
    name: '라이트 선세럼 SPF50+',
    price: '¥1,980',
    feature: '무기자차 · 백탁 없음',
    storeCount: 12,
    tone: 'blush',
  },
  {
    id: 'calming-toner',
    name: '시카 카밍 토너 300ml',
    price: '¥1,540',
    feature: '무향료 · 약산성',
    storeCount: 8,
    tone: 'mint',
  },
  {
    id: 'barrier-cream',
    name: '배리어 리페어 크림',
    price: '¥2,420',
    feature: '세라마이드 · 저자극',
    storeCount: 0,
    tone: 'lilac',
  },
  {
    id: 'water-fit-sun-stick',
    name: '워터핏 선스틱',
    price: '¥1,760',
    feature: '휴대용 · 끈적임 적음',
    storeCount: 5,
    tone: 'sand',
  },
];

/** 후기 화면이 다루는 제품. 지금은 순위 1위 제품으로 고정한다. */
export const REVIEW_TARGET = {
  productName: '라이트 선세럼 SPF50+',
  reviewCount: 128,
};

export interface MockReview {
  id: string;
  /** 프로필 원 안에 넣을 이니셜 */
  initial: string;
  /** 프로필 원 배경. 사용자마다 다르게 돌려 쓴다. */
  tone: PastelTone;
  skinType: SkinTypeCode;
  ageBand: AgeBandCode;
  country: CountryCode;
  /** 0.5 단위 없이 정수로만 둔다 */
  score: number;
  date: string;
  usageMonths: number;
  verified: boolean;
  body: string;
  /** 성분 태그. 번역 키가 있는 코드만 쓴다 */
  tags: AllergenCode[];
}

export const MOCK_REVIEWS: MockReview[] = [
  {
    id: 'r1',
    initial: 'M',
    tone: 'blush',
    skinType: 'COMBINATION',
    ageBand: '20s',
    country: 'jp',
    score: 5,
    date: '2026-09-12',
    usageMonths: 3,
    verified: true,
    body: '흡수가 빠르고 백탁이 거의 없어서 아침에 바르기 편했습니다. 티존이 번들거리는 편인데 오후까지 크게 무너지지 않았어요.',
    tags: ['fragrance'],
  },
  {
    id: 'r2',
    initial: 'L',
    tone: 'mint',
    skinType: 'DRY',
    ageBand: '30s',
    country: 'cn',
    score: 4,
    date: '2026-09-05',
    usageMonths: 1,
    verified: true,
    body: '건조한 편이라 보습 크림을 먼저 바르고 사용했습니다. 자극은 없었지만 겨울에는 조금 당길 것 같습니다.',
    tags: ['essentialOil', 'ethanol'],
  },
  {
    id: 'r3',
    initial: 'S',
    tone: 'sand',
    skinType: 'OILY',
    ageBand: 'teens',
    country: 'kr',
    score: 4,
    date: '2026-08-28',
    usageMonths: 2,
    verified: false,
    body: '끈적임이 적어서 마스크를 써도 답답하지 않았어요. 용량 대비 가격도 괜찮은 편입니다.',
    tags: [],
  },
];

/** 후기 작성 화면의 작성자 정보. 프로필이 붙으면 계정에서 읽어 온다. */
export const MOCK_AUTHOR = {
  name: 'qwer',
  country: 'jp' as CountryCode,
  skinType: 'COMBINATION' as SkinTypeCode,
};

export const CATEGORY_KEYS = ['sunscreen', 'toner', 'cream'] as const;

/**
 * 국가 필터 칩. 'all' 은 강조(브랜드 배경)로 두고 나머지는 국기와 함께 보여준다.
 *
 * 주의: 국기 이모지는 Windows 에서 국기로 렌더되지 않고 'JP' 같은 글자 두 개로 보인다.
 *       OS 폰트에 국기 글리프가 없어서 그렇고, 코드 문제는 아니다.
 *       국기 모양이 꼭 필요하면 SVG 아이콘으로 바꿔야 한다.
 */
export const REVIEW_COUNTRY_FILTERS = [
  { key: 'all', flag: '' },
  { key: 'jp', flag: '🇯🇵' },
  { key: 'cn', flag: '🇨🇳' },
  { key: 'kr', flag: '🇰🇷' },
] as const;
