import { NextResponse } from 'next/server';
import { COUNTRY_CODES } from '@/i18n/types';
import type { CountryCode } from '@/i18n/types';
import { MAX_REVIEW_BODY, validateReviewDraft } from '@/lib/app/reviewRules';
import { currentUserEmail } from '@/server/auth/currentUser';
import { createReview, listReviews, toPublicReview } from '@/server/reviewStore';

/**
 * 후기 목록 조회와 등록.
 *
 * 저장소가 아직 인메모리라 이 파일은 reviewStore 만 부른다.
 * 진짜 DB 가 붙어도 화면 코드는 그대로 두고 reviewStore 안쪽만 바꾸면 된다.
 */

export const dynamic = 'force-dynamic';

const DEFAULT_LIMIT = 2;
const MAX_LIMIT = 50;

const isCountry = (value: string): value is CountryCode =>
  (COUNTRY_CODES as string[]).includes(value);

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;

  const productId = params.get('productId');
  if (!productId) {
    return NextResponse.json({ error: 'productId is required' }, { status: 400 });
  }

  const countryParam = params.get('country');
  if (countryParam && !isCountry(countryParam)) {
    return NextResponse.json({ error: 'unknown country' }, { status: 400 });
  }

  const offset = Math.max(Number(params.get('offset') ?? 0) || 0, 0);
  const limit = Math.min(Math.max(Number(params.get('limit') ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1), MAX_LIMIT);

  const result = listReviews({
    productId,
    country: countryParam ? (countryParam as CountryCode) : undefined,
    offset,
    limit,
  });

  // 작성자 이메일은 내려보내지 않고, 보는 사람이 쓴 후기인지만 표시한다.
  const viewer = currentUserEmail(request);
  return NextResponse.json({ ...result, items: result.items.map((r) => toPublicReview(r, viewer)) });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const draft = payload as {
    productId?: unknown;
    score?: unknown;
    body?: unknown;
    photoUrls?: unknown;
  };

  if (typeof draft.productId !== 'string' || draft.productId.length === 0) {
    return NextResponse.json({ error: 'productId is required' }, { status: 400 });
  }

  const score = typeof draft.score === 'number' ? draft.score : 0;
  const body = typeof draft.body === 'string' ? draft.body : '';

  // 화면에서 먼저 막지만 서버도 같은 규칙으로 한 번 더 본다.
  const problems = validateReviewDraft({ score, body });
  if (problems.length > 0) {
    return NextResponse.json({ error: problems[0], maxBody: MAX_REVIEW_BODY }, { status: 422 });
  }

  const photoUrls = Array.isArray(draft.photoUrls)
    ? draft.photoUrls.filter((url): url is string => typeof url === 'string' && url.length > 0)
    : [];

  const author = currentUserEmail(request);
  const review = createReview({ productId: draft.productId, score, body: body.trim(), photoUrls, authorEmail: author });
  return NextResponse.json(toPublicReview(review, author), { status: 201 });
}
