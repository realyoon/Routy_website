import { NextResponse } from 'next/server';
import { CATEGORY_KEYS } from '@/lib/mock/appMock';
import type { CategoryKey } from '@/lib/mock/appMock';
import { listRanked } from '@/server/ranking';
import { summarizeReviews } from '@/server/reviewStore';

/**
 * 인기 순위 목록. 네이버 검색수 순위(data/ranking.json)에 후기 저장소에서 계산한 별점·후기 수를 붙여 준다.
 * ?category=toner 처럼 주면 그 카테고리만, 순위 번호도 그 안에서 다시 매긴다.
 */

export const dynamic = 'force-dynamic';

const isCategory = (value: string): value is CategoryKey =>
  (CATEGORY_KEYS as readonly string[]).includes(value);

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const category = params.get('category');
  // 화면 언어. ko 면 한국어 제품명, 그 밖은 영문 제품명
  const lang = params.get('lang') ?? undefined;
  if (category && !isCategory(category)) {
    return NextResponse.json({ error: 'unknown category' }, { status: 400 });
  }

  const items = listRanked(category && isCategory(category) ? category : undefined, lang).map((product, index) => ({
    ...product,
    rank: index + 1,
    summary: summarizeReviews(product.id),
  }));

  return NextResponse.json({ items });
}
