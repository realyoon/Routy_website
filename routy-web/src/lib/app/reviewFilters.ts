import type { MockReview, ReviewCountryFilter } from '@/lib/mock/appMock';

/**
 * 국가 필터. 'all' 이면 원본을 그대로 돌려준다.
 * 화면에서 바로 계산해도 되지만, 빈 결과와 개수 갱신이 규칙이라 따로 빼서 테스트한다.
 */
export function filterReviewsByCountry(
  reviews: MockReview[],
  country: ReviewCountryFilter,
): MockReview[] {
  if (country === 'all') return reviews;
  return reviews.filter((review) => review.country === country);
}

export const MAX_PHOTOS = 5;

export interface PhotoAddPlan {
  /** 이번에 받아들일 장 수 */
  accepted: number;
  /** 고른 장 수가 남은 자리보다 많았는지. 안내 문구를 띄울지 판단한다. */
  limitHit: boolean;
}

/**
 * 사진을 몇 장까지 받을지 정한다.
 * 남은 자리만큼만 받고, 넘겼으면 안내 문구를 띄우도록 알려 준다.
 */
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
