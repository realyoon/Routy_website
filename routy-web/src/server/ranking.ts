import type { CategoryKey, PastelTone, RankedProduct } from '@/lib/mock/appMock';
import catalog from '../../data/ranking-products.json';
import ranking from '../../data/ranking.json';

/**
 * 네이버 검색광고 검색수로 계산한 실제 순위 (scripts/ranking/update-ranking.mjs 가 만든 data/ranking.json).
 *
 * 가격·특징·성분·주의 성분은 아직 모으지 않아서 비워 둔다. 특징 칸에는 월 검색수를 보여 준다.
 * 전체 보기는 카테고리별 점수(0~100)를 섞어서 높은 순으로 줄 세운다.
 */

interface RankingEntry {
  rank: number;
  id: string;
  brand: { ko: string; en: string };
  name: string;
  monthlySearches: number;
  score: number;
}

const TONES: Record<CategoryKey, PastelTone> = { sunscreen: 'blush', toner: 'mint', cream: 'lilac' };
const volumeOf = new Map(catalog.products.map((p) => [p.id, p.volume]));
/** 영문 제품명 (영어·중국어·일본어 화면에서 쓴다). 없으면 한국어 이름 */
const nameEnOf = new Map(catalog.products.map((p) => [p.id, p.nameEn]));

interface Ranked extends RankedProduct {
  categoryRank: number;
  score: number;
  brandEn: string;
  nameEn: string;
}

/** 한국어 화면이면 한국어 이름, 그 밖(영어·중국어·일본어)은 영문 브랜드·제품명 */
function localize({ categoryRank: _r, score: _s, brandEn, nameEn, ...product }: Ranked, lang?: string): RankedProduct {
  return lang === 'ko' ? product : { ...product, brand: brandEn, name: nameEn };
}

const ALL: Ranked[] = ranking.categories.flatMap((c) =>
  (c.products as RankingEntry[]).map((p) => ({
    id: p.id,
    brand: p.brand.ko,
    name: p.name,
    brandEn: p.brand.en || p.brand.ko,
    nameEn: nameEnOf.get(p.id) || p.name,
    category: c.code as CategoryKey,
    volume: volumeOf.get(p.id) ?? '',
    price: '-',
    feature: `네이버 월 검색 ${p.monthlySearches.toLocaleString('ko-KR')}회`,
    tone: TONES[c.code as CategoryKey] ?? 'sand',
    keyIngredients: [],
    caution: [],
    categoryRank: p.rank,
    score: p.score,
  })),
);

/** 순위 갱신 날짜 (YYYY-MM-DD) */
export const RANKING_DATE: string = ranking.date;

/** 카테고리를 주면 그 안의 순위대로, 안 주면 점수 높은 순. */
export function listRanked(category?: CategoryKey, lang?: string): RankedProduct[] {
  const items = category
    ? ALL.filter((p) => p.category === category).sort((a, b) => a.categoryRank - b.categoryRank)
    : [...ALL].sort((a, b) => b.score - a.score);
  return items.map((item) => localize(item, lang));
}

export function findRanked(id: string, lang?: string): { product: RankedProduct; rank: number } | undefined {
  const hit = ALL.find((p) => p.id === id);
  if (!hit) return undefined;
  return { product: localize(hit, lang), rank: hit.categoryRank };
}
