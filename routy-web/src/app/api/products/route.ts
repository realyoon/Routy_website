import { NextResponse } from 'next/server';
import { CATEGORY_KEYS, RANKED_PRODUCTS } from '@/lib/mock/appMock';
import type { CategoryKey } from '@/lib/mock/appMock';
import { summarizeReviews } from '@/server/reviewStore';

/**
 * 인기 순위 목록. 제품 정보(목업)에 후기 저장소에서 계산한 별점·후기 수를 붙여 준다.
 * ?category=toner 처럼 주면 그 카테고리만, 순위 번호도 그 안에서 다시 매긴다.
 */

export const dynamic = 'force-dynamic';

const isCategory = (value: string): value is CategoryKey =>
  (CATEGORY_KEYS as readonly string[]).includes(value);

export async function GET(request: Request) {
  const category = new URL(request.url).searchParams.get('category');
  if (category && !isCategory(category)) {
    return NextResponse.json({ error: 'unknown category' }, { status: 400 });
  }

  const items = RANKED_PRODUCTS.filter((p) => (category ? p.category === category : true)).map(
    (product, index) => ({ ...product, rank: index + 1, summary: summarizeReviews(product.id) }),
  );

  return NextResponse.json({ items });
}
