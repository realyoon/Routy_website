'use client';

import { useCallback, useEffect, useState } from 'react';
import { IconStarFilled } from '@tabler/icons-react';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import type { CountryCode } from '@/i18n/types';
import { reviewApi } from '@/lib/api';
import type { ReviewDto } from '@/lib/api';
import { PRODUCT_ID, REVIEW_COUNTRY_KEYS, REVIEW_TARGET } from '@/lib/mock/appMock';
import type { PastelTone, ReviewCountryFilter } from '@/lib/mock/appMock';
import PillChip from './ui/PillChip';
import { GLOW_TAP } from './ui/appStyles';

const PAGE_SIZE = 2;

/**
 * 프로필 원 배경. 후기마다 돌려 쓴다.
 * 배경은 후기 화면 전용 glowPastel 이다. pastel-* 는 다른 화면과 공유하므로 값을 바꾸지 않는다.
 */
const TONES: PastelTone[] = ['blush', 'mint', 'sand', 'lilac'];
const TONE: Record<PastelTone, string> = {
  blush: 'bg-glowPastel-pink text-brand',
  mint: 'bg-glowPastel-mint text-mint-700',
  sand: 'bg-glowPastel-lemon text-[#8A6A3E]',
  lilac: 'bg-glowPastel-lavender text-[#6B5B8A]',
};

type Phase = 'loading' | 'ready' | 'failed';

/**
 * 후기 목록 화면의 스크롤 영역 내용. 상단 바와 작성 버튼은 페이지(reviews/page.tsx)가 그린다.
 */
export default function ReviewsPanel() {
  const t = useTranslations('app.reviews');
  const tSignup = useTranslations('auth.signup');

  const [country, setCountry] = useState<ReviewCountryFilter>('all');
  const [reviews, setReviews] = useState<ReviewDto[]>([]);
  const [total, setTotal] = useState(0);
  const [average, setAverage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [phase, setPhase] = useState<Phase>('loading');
  const [loadingMore, setLoadingMore] = useState(false);

  /** 첫 페이지를 다시 불러온다. 국가를 바꾸거나 다시 시도할 때 쓴다. */
  const loadFirstPage = useCallback(async (next: ReviewCountryFilter) => {
    setPhase('loading');
    try {
      const data = await reviewApi.list({
        productId: PRODUCT_ID,
        // '전체'면 국가 파라미터를 보내지 않는다. 거르는 일은 서버가 한다.
        country: next === 'all' ? undefined : (next as CountryCode),
        offset: 0,
        limit: PAGE_SIZE,
      });
      setReviews(data.items);
      setTotal(data.total);
      setAverage(data.averageScore);
      setHasMore(data.hasMore);
      setPhase('ready');
    } catch {
      setPhase('failed');
    }
  }, []);

  useEffect(() => {
    void loadFirstPage(country);
  }, [country, loadFirstPage]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const data = await reviewApi.list({
        productId: PRODUCT_ID,
        country: country === 'all' ? undefined : (country as CountryCode),
        offset: reviews.length,
        limit: PAGE_SIZE,
      });
      setReviews((prev) => [...prev, ...data.items]);
      setTotal(data.total);
      setAverage(data.averageScore);
      setHasMore(data.hasMore);
    } catch {
      // 더 보기 실패는 목록을 지우지 않는다. 버튼을 다시 누르면 재시도된다.
      setHasMore(true);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    // 아래쪽 여백은 우측 하단 작성 버튼에 마지막 카드가 가리지 않게 남겨 둔다.
    <div className="flex flex-col gap-3 px-5 pb-[96px] pt-4">
      {/* 개수와 평균 별점은 전부 API 응답 값이다. */}
      <p className="text-[14px] font-medium text-glow-inkMuted">
        {t('summary', { product: REVIEW_TARGET.productName, count: total })}
        {phase === 'ready' && total > 0 ? ` · ${t('average', { score: average.toFixed(1) })}` : ''}
      </p>

      {/* 국가 필터. 누르면 국가를 파라미터에 실어 서버에 다시 요청한다. */}
      <div
        role="group"
        aria-label={t('countryLabel')}
        className="-mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5"
      >
        {REVIEW_COUNTRY_KEYS.map((key) => (
          <PillChip
            key={key}
            palette="glow"
            tone={key === country ? 'solid' : 'plain'}
            onClick={() => setCountry(key)}
          >
            {t(`countries.${key}`)}
          </PillChip>
        ))}
      </div>

      {phase === 'loading' ? <ReviewSkeleton label={t('loading')} /> : null}

      {phase === 'failed' ? (
        <div className="flex flex-col items-center gap-3 rounded-[14px] bg-glow-surface px-4 py-8">
          <p role="alert" className="text-center text-[13px] font-medium leading-[1.6] text-glow-inkMuted">
            {t('loadFailed')}
          </p>
          <button
            type="button"
            onClick={() => void loadFirstPage(country)}
            className={`rounded-full bg-glow-primary px-5 py-2.5 text-[13px] font-extrabold text-glow-ink ${GLOW_TAP}`}
          >
            {t('retry')}
          </button>
        </div>
      ) : null}

      {phase === 'ready' && reviews.length === 0 ? (
        <p className="rounded-[14px] bg-glow-surface px-4 py-8 text-center text-[13px] font-medium leading-[1.6] text-glow-inkMuted">
          {t('empty')}
        </p>
      ) : null}

      {phase === 'ready' && reviews.length > 0 ? (
        <>
          <ul aria-label={t('listLabel')} className="flex flex-col">
            {reviews.map((review, index) => (
              <li
                key={review.id}
                className="border-b border-glow-outline py-4 first:pt-1 last:border-b-0"
              >
                <article className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={clsx(
                        'flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-[14px] font-bold',
                        TONE[TONES[index % TONES.length]],
                      )}
                    >
                      {review.initial}
                    </span>

                    <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                      <span className="truncate text-[14px] font-bold leading-none text-glow-ink">
                        {tSignup(`skinType.options.${review.skinType}.title`)} ·{' '}
                        {tSignup(`ageRanges.${review.ageBand}`)} ·{' '}
                        {tSignup(`countries.${review.country}`)}
                      </span>

                      <span className="flex items-center gap-1 leading-none">
                        <span className="flex" aria-hidden="true">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <IconStarFilled
                              key={n}
                              size={14}
                              className={n <= review.score ? 'text-glow-primary' : 'text-starEmpty'}
                            />
                          ))}
                        </span>
                        <span className="text-[12.5px] font-bold text-glow-inkMuted">
                          {review.score.toFixed(1)}
                        </span>
                        <span className="sr-only">{t('rating', { score: review.score })}</span>
                      </span>
                    </span>
                  </div>

                  <p className="text-[12px] font-medium leading-none text-glow-inkMuted/80">
                    {review.date} · {t('usage', { months: review.usageMonths })}
                    {review.verified ? ` · ${t('verified')}` : ''}
                  </p>

                  <p className="text-[14.5px] font-medium leading-[1.6] text-glow-ink">{review.body}</p>

                  {review.photoUrls.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {review.photoUrls.map((url) => (
                        <li key={url}>
                          {/* 업로드 스텁이 내려주는 임의 경로라 next/image 를 쓸 수 없다. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt=""
                            className="h-[64px] w-[64px] rounded-[10px] border border-glow-outline object-cover"
                          />
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {review.tags.length > 0 ? (
                    <ul className="flex flex-wrap gap-1">
                      {review.tags.map((tag) => (
                        <li
                          key={tag}
                          className="rounded-full bg-mint-50 px-2.5 py-[5px] text-[12px] font-bold leading-none text-mint-700"
                        >
                          {tSignup(`allergy.options.${tag}`)}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </article>
              </li>
            ))}
          </ul>

          {hasMore ? (
            <button
              type="button"
              onClick={() => void loadMore()}
              aria-busy={loadingMore || undefined}
              className={`w-full rounded-[14px] border-[1.5px] border-glow-outline bg-glow-surface py-[12px] text-[13.5px] font-bold text-glow-inkMuted ${GLOW_TAP}`}
            >
              {loadingMore ? t('loadingMore') : t('more')}
            </button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** 불러오는 동안 자리만 잡아 두는 뼈대. */
function ReviewSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col gap-4 py-2">
      {[0, 1].map((n) => (
        <div key={n} className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="h-[34px] w-[34px] shrink-0 animate-pulse rounded-full bg-edge" />
            <span className="h-[12px] w-[140px] animate-pulse rounded-full bg-edge" />
          </div>
          <span className="h-[10px] w-[110px] animate-pulse rounded-full bg-edge-soft" />
          <span className="h-[10px] w-full animate-pulse rounded-full bg-edge-soft" />
          <span className="h-[10px] w-4/5 animate-pulse rounded-full bg-edge-soft" />
        </div>
      ))}
    </div>
  );
}
