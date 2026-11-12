import { NextResponse } from 'next/server';
import { categoryRank, findProduct } from '@/lib/mock/appMock';
import { summarizeReviews } from '@/server/reviewStore';

/** 제품 상세. 제품 정보(목업) + 카테고리 안 순위 + 별점 요약. */

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = findProduct(id);
  if (!product) return NextResponse.json({ error: 'not found' }, { status: 404 });

  return NextResponse.json({
    ...product,
    rank: categoryRank(product),
    summary: summarizeReviews(product.id),
  });
}
