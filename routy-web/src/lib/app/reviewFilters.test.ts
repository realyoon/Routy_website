import { describe, expect, it } from 'vitest';
import { MOCK_REVIEWS } from '@/lib/mock/appMock';
import { MAX_PHOTOS, filterReviewsByCountry, planPhotoAdd } from './reviewFilters';

describe('국가 필터', () => {
  it("'전체'는 모든 후기를 그대로 돌려준다", () => {
    expect(filterReviewsByCountry(MOCK_REVIEWS, 'all')).toHaveLength(MOCK_REVIEWS.length);
  });

  it('국가를 고르면 그 국가 후기만 남는다', () => {
    const jp = filterReviewsByCountry(MOCK_REVIEWS, 'jp');
    expect(jp).toHaveLength(1);
    expect(jp.every((r) => r.country === 'jp')).toBe(true);

    expect(filterReviewsByCountry(MOCK_REVIEWS, 'cn')).toHaveLength(1);
    expect(filterReviewsByCountry(MOCK_REVIEWS, 'kr')).toHaveLength(1);
  });

  it("'전체'로 되돌리면 전체 목록이 복원된다", () => {
    const filtered = filterReviewsByCountry(MOCK_REVIEWS, 'jp');
    expect(filtered.length).toBeLessThan(MOCK_REVIEWS.length);
    expect(filterReviewsByCountry(MOCK_REVIEWS, 'all')).toEqual(MOCK_REVIEWS);
  });

  it('해당 국가 후기가 없으면 빈 배열이 된다 (빈 상태 문구를 띄우는 조건)', () => {
    const onlyJp = MOCK_REVIEWS.filter((r) => r.country === 'jp');
    expect(filterReviewsByCountry(onlyJp, 'kr')).toEqual([]);
  });

  it('원본 배열을 건드리지 않는다', () => {
    const before = MOCK_REVIEWS.length;
    filterReviewsByCountry(MOCK_REVIEWS, 'jp');
    expect(MOCK_REVIEWS).toHaveLength(before);
  });
});

describe('사진 첨부 개수 제한', () => {
  it('빈 상태에서 5장까지는 모두 받는다', () => {
    expect(planPhotoAdd(0, 5)).toEqual({ accepted: 5, limitHit: false });
  });

  it('남은 자리만큼만 받고 넘치면 알린다', () => {
    expect(planPhotoAdd(3, 4)).toEqual({ accepted: 2, limitHit: true });
    expect(planPhotoAdd(4, 1)).toEqual({ accepted: 1, limitHit: false });
  });

  it('이미 꽉 찼으면 한 장도 받지 않는다', () => {
    expect(planPhotoAdd(MAX_PHOTOS, 1)).toEqual({ accepted: 0, limitHit: true });
  });

  it('한 번에 6장을 골라도 5장만 받는다', () => {
    expect(planPhotoAdd(0, 6)).toEqual({ accepted: 5, limitHit: true });
  });

  it('아무것도 고르지 않으면 안내도 띄우지 않는다', () => {
    expect(planPhotoAdd(2, 0)).toEqual({ accepted: 0, limitHit: false });
  });
});
