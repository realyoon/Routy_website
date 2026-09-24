/**
 * 아직 API 가 없는 화면(인기 순위)의 임시 데이터와, 화면이 쓰는 코드 값들.
 *
 * 후기와 작성자 프로필은 서버(`/api/reviews`, `/api/profile/me`)로 옮겼다.
 * 여기 남은 제품 데이터는 추천 엔진이 붙으면 교체된다.
 *
 * 제품명·가격처럼 사람이 쓴 내용은 번역 대상이 아니라 데이터라서
 * messages/*.json 이 아니라 여기에 둔다. 화면 라벨과 안내 문구는 전부 messages 에서 읽는다.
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

/** 후기 화면이 다루는 제품 ID. API 요청 파라미터로 나간다. */
export const PRODUCT_ID = 'light-sun-serum';

/**
 * 후기 화면 상단에 보여줄 제품 이름.
 * 개수와 평균 별점은 API 응답에서 읽으므로 여기 두지 않는다.
 */
export const REVIEW_TARGET = {
  productName: '라이트 선세럼 SPF50+',
};

export const CATEGORY_KEYS = ['sunscreen', 'toner', 'cream'] as const;

/**
 * 국가 필터 칩. 'all' 은 브랜드 배경으로 강조하고 나머지는 흰 배경으로 둔다.
 * 국기 아이콘은 아직 넣지 않는다.
 */
export const REVIEW_COUNTRY_KEYS = ['all', 'jp', 'cn', 'kr'] as const;

/** 'all' 이거나 후기가 달린 국가 코드. 화면의 필터 상태 타입이다. */
export type ReviewCountryFilter = (typeof REVIEW_COUNTRY_KEYS)[number];
