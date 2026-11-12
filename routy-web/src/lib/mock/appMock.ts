import type { AllergenCode } from '@/i18n/types';

/**
 * 아직 API 가 없는 화면(인기 순위·제품 상세)의 임시 데이터와, 화면이 쓰는 코드 값들.
 *
 * 후기와 작성자 프로필은 서버(`/api/reviews`, `/api/profile/me`)에 있다.
 * 별점·후기 수는 여기 두지 않고 후기 저장소에서 계산해 `/api/products` 가 붙여 준다.
 * 여기 남은 제품 데이터는 백엔드 제품 API(routy-backend `/products`)가 붙으면 교체된다.
 *
 * 제품명·가격처럼 사람이 쓴 내용은 번역 대상이 아니라 데이터라서
 * messages/*.json 이 아니라 여기에 둔다. 화면 라벨과 안내 문구는 전부 messages 에서 읽는다.
 */

/** 제품 썸네일·프로필 원에 쓰는 파스텔. 실제 색은 tailwind.config.ts 에 있다. */
export type PastelTone = 'blush' | 'mint' | 'sand' | 'lilac';

export const CATEGORY_KEYS = ['sunscreen', 'toner', 'cream'] as const;
export type CategoryKey = (typeof CATEGORY_KEYS)[number];

export interface RankedProduct {
  id: string;
  brand: string;
  name: string;
  category: CategoryKey;
  /** 용량 표기 그대로 (예: '50ml') */
  volume: string;
  price: string;
  /** 이름 아래 붙는 짧은 특징 한 줄. 효능을 단정하는 표현은 쓰지 않는다. */
  feature: string;
  /** 재고가 있는 매장 수. 0 이면 품절로 표시한다. */
  storeCount: number;
  /** 썸네일이 없어 파스텔 타일로 대신하는 자리. 제품 성격에 맞는 색을 고른다. */
  tone: PastelTone;
  /** 성분 탭에 보여 줄 대표 성분(전성분이 아니라 눈에 띄는 것만) */
  keyIngredients: string[];
  /** 가입 화면 '알레르기·기피 성분' 코드 중 이 제품에 든 것 */
  caution: AllergenCode[];
}

/** 배열 순서가 곧 순위다(데모 순위). 카테고리를 고르면 그 안에서 같은 순서로 다시 번호를 매긴다. */
export const RANKED_PRODUCTS: RankedProduct[] = [
  {
    id: 'light-sun-serum',
    brand: 'Glow Lab',
    name: '라이트 선세럼 SPF50+',
    category: 'sunscreen',
    volume: '50ml',
    price: '¥1,980',
    feature: '무기자차 · 백탁 적음',
    storeCount: 12,
    tone: 'blush',
    keyIngredients: ['징크옥사이드', '나이아신아마이드', '병풀추출물'],
    caution: ['fragrance'],
  },
  {
    id: 'calming-toner',
    brand: 'Cica Garden',
    name: '시카 카밍 토너 300ml',
    category: 'toner',
    volume: '300ml',
    price: '¥1,540',
    feature: '무향료 · 약산성',
    storeCount: 8,
    tone: 'mint',
    keyIngredients: ['병풀추출물', '판테놀', '글리세린'],
    caution: [],
  },
  {
    id: 'barrier-cream',
    brand: 'Dermacloud',
    name: '배리어 리페어 크림',
    category: 'cream',
    volume: '80ml',
    price: '¥2,420',
    feature: '세라마이드 · 저자극 테스트 완료',
    storeCount: 0,
    tone: 'lilac',
    keyIngredients: ['세라마이드NP', '스쿠알란', '콜레스테롤'],
    caution: ['silicone'],
  },
  {
    id: 'water-fit-sun-stick',
    brand: 'Glow Lab',
    name: '워터핏 선스틱',
    category: 'sunscreen',
    volume: '19g',
    price: '¥1,760',
    feature: '휴대용 · 끈적임 적음',
    storeCount: 5,
    tone: 'sand',
    keyIngredients: ['에틸헥실트리아존', '호호바씨오일'],
    caution: ['ethanol'],
  },
  {
    id: 'mochi-ceramide-toner',
    brand: 'Seoul Dew',
    name: '모찌 세라마이드 토너 500ml',
    category: 'toner',
    volume: '500ml',
    price: '¥1,880',
    feature: '대용량 · 촉촉한 마무리',
    storeCount: 15,
    tone: 'blush',
    keyIngredients: ['세라마이드NP', '히알루론산', '베타인'],
    caution: ['fragrance', 'paraben'],
  },
  {
    id: 'green-tea-gel-cream',
    brand: 'Jeju Leaf',
    name: '녹차 수분 젤 크림',
    category: 'cream',
    volume: '100ml',
    price: '¥2,090',
    feature: '가벼운 젤 · 산뜻한 사용감',
    storeCount: 9,
    tone: 'mint',
    keyIngredients: ['녹차추출물', '알로에베라잎즙', '판테놀'],
    caution: ['essentialOil'],
  },
  {
    id: 'rice-glow-toner',
    brand: 'Hanok Skin',
    name: '쌀겨 글로우 토너',
    category: 'toner',
    volume: '200ml',
    price: '¥1,650',
    feature: '은은한 광채 · 매끈한 결',
    storeCount: 3,
    tone: 'sand',
    keyIngredients: ['쌀겨추출물', '나이아신아마이드'],
    caution: ['ethanol'],
  },
  {
    id: 'peptide-night-cream',
    brand: 'Dermacloud',
    name: '펩타이드 나이트 크림',
    category: 'cream',
    volume: '50ml',
    price: '¥2,980',
    feature: '쫀쫀한 텍스처 · 밤 루틴용',
    storeCount: 6,
    tone: 'lilac',
    keyIngredients: ['펩타이드', '시어버터', '아데노신'],
    caution: ['fragrance'],
  },
];

export function findProduct(id: string): RankedProduct | undefined {
  return RANKED_PRODUCTS.find((product) => product.id === id);
}

/** 카테고리 안에서의 순위(1부터). 순위표에 없으면 0 */
export function categoryRank(product: RankedProduct): number {
  return RANKED_PRODUCTS.filter((p) => p.category === product.category).indexOf(product) + 1;
}

/**
 * 국가 필터 칩. 'all' 은 브랜드 배경으로 강조하고 나머지는 흰 배경으로 둔다.
 * 국기 아이콘은 아직 넣지 않는다.
 */
export const REVIEW_COUNTRY_KEYS = ['all', 'jp', 'cn', 'kr'] as const;

/** 'all' 이거나 후기가 달린 국가 코드. 화면의 필터 상태 타입이다. */
export type ReviewCountryFilter = (typeof REVIEW_COUNTRY_KEYS)[number];
