'use client';

import { useCallback, useEffect, useState } from 'react';
import { IconTrash } from '@tabler/icons-react';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import type { CountryCode } from '@/i18n/types';
import { reviewApi } from '@/lib/api';
import type { ReviewDto } from '@/lib/api';
import { REVIEW_COUNTRY_KEYS } from '@/lib/mock/appMock';
import type { PastelTone, ReviewCountryFilter } from '@/lib/mock/appMock';
import PillChip from '../ui/PillChip';
import { GLOW_TAP } from '../ui/appStyles';
import Stars from './Stars';

const PAGE_SIZE = 3;

/** 프로필 원 배경. 후기마다 돌려 쓴다. */
const TONES: PastelTone[] = ['blush', 'mint', 'sand', 'lilac'];
const TONE: Record<PastelTone, string> = {
  blush: 'bg-glowPastel-pink',
  mint: 'bg-glowPastel-mint',
  sand: 'bg-glowPastel-lemon',
  lilac: 'bg-glowPastel-lavender',
};

type Phase = 'loading' | 'ready' | 'failed';

/**
 * 제품 화면의 후기 목록. 국가 칩으로 거르고 '더 보기'로 이어 불러온다.
 * refreshKey 가 바뀌면(후기를 새로 등록하면) 첫 페이지부터 다시 불러온다.
 */
export default function ProductReviews({
  productId,
  refreshKey,
  onChanged,
}: {
  productId: string;
  refreshKey: number;
  /** 후기를 지웠을 때 부르는 함수 (제품 화면이 별점 요약을 다시 불러온다) */
  onChanged?: () => void;
}) {
  const t = useTranslations('app.reviews');
  const tSignup = useTranslations('auth.signup');

  const [country, setCountry] = useState<ReviewCountryFilter>('all');
  const [reviews, setReviews] = useState<ReviewDto[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [phase, setPhase] = useState<Phase>('loading');
  const [loadingMore, setLoadingMore] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const countryParam = (filter: ReviewCountryFilter) =>
    filter === 'all' ? undefined : (filter as CountryCode);

  const loadFirstPage = useCallback(
    async (next: ReviewCountryFilter) => {
      setPhase('loading');
      try {
        const data = await reviewApi.list({ productId, country: countryParam(next), offset: 0, limit: PAGE_SIZE });
        setReviews(data.items);
        setHasMore(data.hasMore);
        setPhase('ready');
      } catch {
        setPhase('failed');
      }
    },
    [productId],
  );

  useEffect(() => {
    void loadFirstPage(country);
  }, [country, loadFirstPage, refreshKey]);

  /** 내가 쓴 후기 삭제. 확인을 받은 뒤 지우고, 목록과 별점 요약을 다시 불러온다. */
  const removeReview = async (id: string) => {
    if (!window.confirm(t('deleteConfirm'))) return;
    setDeletingId(id);
    try {
      await reviewApi.remove(id);
      onChanged?.();
      await loadFirstPage(country);
    } catch {
      window.alert(t('deleteFailed'));
    } finally {
      setDeletingId(null);
    }
  };

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const data = await reviewApi.list({
        productId,
        country: countryParam(country),
        offset: reviews.length,
        limit: PAGE_SIZE,
      });
      setReviews((prev) => [...prev, ...data.items]);
      setHasMore(data.hasMore);
    } catch {
      // 더 보기 실패는 목록을 지우지 않는다. 버튼을 다시 누르면 재시도된다.
      setHasMore(true);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={t('countryLabel')} className="-mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5">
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
        <div className="flex flex-col items-center gap-3 rounded-[20px] bg-glow-surface px-4 py-8">
          <p role="alert" className="text-center text-[13.5px] font-medium text-glow-inkMuted">
            {t('loadFailed')}
          </p>
          <button
            type="button"
            onClick={() => void loadFirstPage(country)}
            className={`h-[40px] rounded-[14px] bg-glow-primary px-5 text-[13.5px] font-extrabold text-glow-ink ${GLOW_TAP}`}
          >
            {t('retry')}
          </button>
        </div>
      ) : null}

      {phase === 'ready' && reviews.length === 0 ? (
        <p className="rounded-[20px] bg-glow-surface px-4 py-8 text-center text-[13.5px] font-medium text-glow-inkMuted">
          {t('empty')}
        </p>
      ) : null}

      {phase === 'ready' && reviews.length > 0 ? (
        <>
          <ul aria-label={t('listLabel')} className="flex flex-col">
            {reviews.map((review, index) => (
              <li key={review.id} className="border-b border-glow-outline py-4 first:pt-1 last:border-b-0">
                <article className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={clsx(
                        'flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full text-[15px] font-extrabold text-glow-ink',
                        TONE[TONES[index % TONES.length]],
                      )}
                    >
                      {review.initial}
                    </span>

                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex min-w-0 items-baseline gap-1.5">
                        <span className="shrink-0 text-[14px] font-bold leading-none text-glow-ink">{review.nickname}</span>
                        <span className="truncate text-[12px] font-medium leading-none text-glow-inkMuted">
                          {tSignup(`ageRanges.${review.ageBand}`)}/{tSignup(`skinType.options.${review.skinType}.title`)}/
                          {tSignup(`countries.${review.country}`)}
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5 leading-none">
                        <Stars score={review.score} size={14} />
                        <span className="sr-only">{t('rating', { score: review.score })}</span>
                        <span className="text-[12px] font-medium text-glow-inkMuted">{review.date.split('-').join('.')}</span>
                      </span>
                    </span>

                    {review.mine ? (
                      <button
                        type="button"
                        onClick={() => void removeReview(review.id)}
                        disabled={deletingId === review.id}
                        aria-label={t('delete')}
                        title={t('delete')}
                        className={clsx(
                          'flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full text-glow-inkMuted hover:bg-glow-surface hover:text-glow-danger',
                          GLOW_TAP,
                          deletingId === review.id && 'opacity-50',
                        )}
                      >
                        <IconTrash size={19} stroke={1.8} aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>

                  <p className="text-[14.5px] font-medium leading-[1.65] text-glow-ink">{review.body}</p>

                  {review.photoUrls.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {review.photoUrls.map((url) => (
                        <li key={url}>
                          {/* 업로드 스텁이 내려주는 임의 경로라 next/image 를 쓸 수 없다. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="" className="h-[72px] w-[72px] rounded-[12px] border border-glow-outline object-cover" />
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[12px] font-medium text-glow-inkMuted">
                      {t('usage', { months: review.usageMonths })}
                    </span>
                    {review.verified ? (
                      <span className="rounded-full bg-glow-accent px-2 py-[4px] text-[11px] font-bold leading-none text-glow-ink">
                        {t('verified')}
                      </span>
                    ) : null}
                    {review.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-glow-surface px-2 py-[4px] text-[11px] font-bold leading-none text-glow-inkMuted"
                      >
                        {tSignup(`allergy.options.${tag}`)}
                      </span>
                    ))}
                  </div>
                </article>
              </li>
            ))}
          </ul>

          {hasMore ? (
            <button
              type="button"
              onClick={() => void loadMore()}
              aria-busy={loadingMore || undefined}
              className={`h-[48px] w-full rounded-[14px] border border-glow-outlineTint bg-glow-surface text-[14px] font-bold text-glow-ink ${GLOW_TAP}`}
            >
              {loadingMore ? t('loadingMore') : t('more')}
            </button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function ReviewSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col gap-5 py-2">
      {[0, 1].map((n) => (
        <div key={n} className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <span className="h-[38px] w-[38px] shrink-0 animate-pulse rounded-full bg-glow-surface" />
            <span className="h-[12px] w-[150px] animate-pulse rounded-full bg-glow-surface" />
          </div>
          <span className="h-[10px] w-full animate-pulse rounded-full bg-glow-surface" />
          <span className="h-[10px] w-4/5 animate-pulse rounded-full bg-glow-surface" />
        </div>
      ))}
    </div>
  );
}
