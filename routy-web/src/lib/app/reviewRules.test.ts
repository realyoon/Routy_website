import { describe, expect, it } from 'vitest';
import {
  MAX_PHOTOS,
  MAX_PHOTO_MB,
  MAX_REVIEW_BODY,
  isPhotoTooLarge,
  planPhotoAdd,
  validateReviewDraft,
} from './reviewRules';

const mb = (n: number) => n * 1024 * 1024;

describe('후기 등록 유효성', () => {
  it('별점과 본문이 모두 있으면 통과한다', () => {
    expect(validateReviewDraft({ score: 4, body: '좋아요' })).toEqual([]);
  });

  it('본문이 짧거나 비어 있어도 통과한다 (최소 길이 없음)', () => {
    expect(validateReviewDraft({ score: 5, body: 'a' })).toEqual([]);
    expect(validateReviewDraft({ score: 5, body: '' })).toEqual([]);
  });

  it('별점을 고르지 않으면 걸린다', () => {
    expect(validateReviewDraft({ score: 0, body: '좋아요' })).toEqual(['ratingRequired']);
  });

  it('별점 범위를 벗어나면 걸린다', () => {
    expect(validateReviewDraft({ score: 6, body: 'a'.repeat(30) })).toContain('ratingRequired');
    expect(validateReviewDraft({ score: -1, body: 'a'.repeat(30) })).toContain('ratingRequired');
  });

  it('본문 경계값 - 100자는 통과하고 101자는 걸린다', () => {
    expect(validateReviewDraft({ score: 5, body: 'a'.repeat(MAX_REVIEW_BODY) })).toEqual([]);
    expect(validateReviewDraft({ score: 5, body: 'a'.repeat(MAX_REVIEW_BODY + 1) })).toEqual([
      'bodyTooLong',
    ]);
  });

  it('앞뒤 공백은 길이로 세지 않는다', () => {
    expect(validateReviewDraft({ score: 5, body: '   ' + 'a'.repeat(MAX_REVIEW_BODY) + '   ' })).toEqual([]);
  });

  it('둘 다 문제면 둘 다 알려 준다', () => {
    expect(validateReviewDraft({ score: 0, body: 'a'.repeat(MAX_REVIEW_BODY + 1) })).toEqual([
      'ratingRequired',
      'bodyTooLong',
    ]);
  });
});

describe('사진 첨부 개수 제한', () => {
  it('빈 상태에서 5장까지는 모두 받는다', () => {
    expect(planPhotoAdd(0, MAX_PHOTOS)).toEqual({ accepted: 5, limitHit: false });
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

describe('사진 용량 제한', () => {
  it('10MB 이하는 통과하고 넘으면 걸린다', () => {
    expect(isPhotoTooLarge(mb(MAX_PHOTO_MB))).toBe(false);
    expect(isPhotoTooLarge(mb(MAX_PHOTO_MB) + 1)).toBe(true);
  });

  it('작은 파일은 당연히 통과한다', () => {
    expect(isPhotoTooLarge(mb(1))).toBe(false);
    expect(isPhotoTooLarge(0)).toBe(false);
  });
});
