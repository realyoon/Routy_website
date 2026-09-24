'use client';

import { useCallback, useEffect, useState } from 'react';
import { IconStarFilled } from '@tabler/icons-react';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { CountryCode } from '@/i18n/types';
import { reviewApi } from '@/lib/api';
import type { ReviewDto } from '@/lib/api';
import { PRODUCT_ID, REVIEW_COUNTRY_KEYS, REVIEW_TARGET } from '@/lib/mock/appMock';
import type { PastelTone, ReviewCountryFilter } from '@/lib/mock/appMock';
import SideTabs from './SideTabs';
import StageNotice from './StageNotice';
import PillChip from './ui/PillChip';
import { APP_TAP } from './ui/appStyles';

const PAGE_SIZE = 2;

/** 프로필 원 배경. 후기마다 돌려 쓴다. */
const TONES: PastelTone[] = ['blush', 'mint', 'sand', 'lilac'];
const TONE: Record<PastelTone, string> = {
  blush: 'bg-pastel-blush text-brand',
  mint: 'bg-pastel-mint text-mint-700',
  sand: 'bg-pastel-sand text-[#8A6A3E]',
  lilac: 'bg-pastel-lilac text-[#6B5B8A]',
};

type Phase = 'loading' | 'ready' | 'failed';

/** 후기 화면의 좌측 패널. 우측 챗봇 패널과 헤더는 메인 화면 것을 그대로 쓴다. */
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
    <div className="flex flex-col gap-3 p-5">
      <SideTabs value="reviews" />
      <StageNotice />

      {/* 개수와 평균 별점은 전부 API 응답 값이다. */}
      <p className="text-[14px] font-medium text-brand-soft">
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
            tone={key === country ? 'solid' : 'plain'}
            onClick={() => setCountry(key)}
          >
            {t(`countries.${key}`)}
          </PillChip>
        ))}
      </div>

      {phase === 'loading' ? <ReviewSkeleton label={t('loading')} /> : null}

      {phase === 'failed' ? (
        <div className="flex flex-col items-center gap-3 rounded-[11px] bg-white px-4 py-8">
          <p role="alert" className="text-center text-[13px] leading-[1.6] text-ink-500">
            {t('loadFailed')}
          </p>
          <button
            type="button"
            onClick={() => void loadFirstPage(country)}
            className={`rounded-full bg-brand px-5 py-2.5 text-[13px] font-bold text-white ${APP_TAP}`}
          >
            {t('retry')}
          </button>
        </div>
      ) : null}

      {phase === 'ready' && reviews.length === 0 ? (
        <p className="rounded-[11px] bg-white px-4 py-8 text-center text-[13px] leading-[1.6] text-ink-500">
          {t('empty')}
        </p>
      ) : null}

      {phase === 'ready' && reviews.length > 0 ? (
        <>
          <ul aria-label={t('listLabel')} className="flex flex-col">
            {reviews.map((review, index) => (
              <li
                key={review.id}
                className="border-b border-edge-soft py-4 first:pt-1 last:border-b-0"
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
                      <span className="truncate text-[14px] font-bold leading-none text-ink-900">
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
                              className={n <= review.score ? 'text-brand' : 'text-starEmpty'}
                            />
                          ))}
                        </span>
                        <span className="text-[12.5px] font-bold text-ink-500">
                          {review.score.toFixed(1)}
                        </span>
                        <span className="sr-only">{t('rating', { score: review.score })}</span>
                      </span>
                    </span>
                  </div>

                  <p className="text-[12px] leading-none text-ink-400">
                    {review.date} · {t('usage', { months: review.usageMonths })}
                    {review.verified ? ` · ${t('verified')}` : ''}
                  </p>

                  <p className="text-[14.5px] leading-[1.6] text-ink-900">{review.body}</p>

                  {review.photoUrls.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {review.photoUrls.map((url) => (
                        <li key={url}>
                          {/* 업로드 스텁이 내려주는 임의 경로라 next/image 를 쓸 수 없다. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt=""
                            className="h-[64px] w-[64px] rounded-[9px] border border-edge object-cover"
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
              className={`w-full rounded-[11px] border border-edge bg-white py-[12px] text-[13.5px] font-bold text-ink-500 ${APP_TAP}`}
            >
              {loadingMore ? t('loadingMore') : t('more')}
            </button>
          ) : null}
        </>
      ) : null}

      <Link
        href="/app/reviews/new"
        className={`flex w-full items-center justify-center rounded-[11px] bg-brand py-[14px] text-[15px] font-bold text-white ${APP_TAP}`}
      >
        {t('write')}
      </Link>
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
