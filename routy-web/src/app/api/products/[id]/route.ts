import { NextResponse } from 'next/server';
import { findRanked } from '@/server/ranking';
import { summarizeReviews } from '@/server/reviewStore';

/** 제품 상세. 네이버 검색수 순위의 제품 정보 + 카테고리 안 순위 + 별점 요약. */

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // 화면 언어. ko 면 한국어 제품명, 그 밖은 영문 제품명
  const hit = findRanked(id, new URL(request.url).searchParams.get('lang') ?? undefined);
  if (!hit) return NextResponse.json({ error: 'not found' }, { status: 404 });

  return NextResponse.json({
    ...hit.product,
    rank: hit.rank,
    summary: summarizeReviews(hit.product.id),
  });
}
