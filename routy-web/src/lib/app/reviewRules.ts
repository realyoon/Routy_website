/**
 * 후기 작성 규칙. 화면과 API 라우트가 같은 함수를 쓴다.
 * 문구가 아니라 번역 키를 돌려주는 것은 zod 스키마(lib/validation/auth.ts)와 같은 방식이다.
 */

/** 후기 본문 최대 길이. 최소 길이는 두지 않는다(별점만 남겨도 된다). */
export const MAX_REVIEW_BODY = 100;

/** 사진 최대 장 수 */
export const MAX_PHOTOS = 5;

/** 사진 한 장의 최대 용량 (MB) */
export const MAX_PHOTO_MB = 10;

export type ReviewProblem = 'ratingRequired' | 'bodyTooLong';

export interface ReviewDraft {
  score: number;
  body: string;
}

/** 빠진 값의 키를 순서대로 돌려준다. 비어 있으면 등록할 수 있다. */
export function validateReviewDraft({ score, body }: ReviewDraft): ReviewProblem[] {
  const problems: ReviewProblem[] = [];
  if (score < 1 || score > 5) problems.push('ratingRequired');
  if (body.trim().length > MAX_REVIEW_BODY) problems.push('bodyTooLong');
  return problems;
}

export interface PhotoAddPlan {
  /** 이번에 받아들일 장 수 */
  accepted: number;
  /** 고른 장 수가 남은 자리보다 많았는지 */
  limitHit: boolean;
}

/** 남은 자리만큼만 받고, 넘겼으면 안내 문구를 띄우도록 알려 준다. */
export function planPhotoAdd(
  currentCount: number,
  pickedCount: number,
  max: number = MAX_PHOTOS,
): PhotoAddPlan {
  const room = Math.max(max - currentCount, 0);
  return {
    accepted: Math.min(pickedCount, room),
    limitHit: pickedCount > room,
  };
}

/** 장당 용량 제한. 업로드를 시도하기 전에 거른다. */
export function isPhotoTooLarge(sizeBytes: number, maxMb: number = MAX_PHOTO_MB): boolean {
  return sizeBytes > maxMb * 1024 * 1024;
}
