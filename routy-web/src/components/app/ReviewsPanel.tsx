'use client';

import { useMemo, useState } from 'react';
import { IconStarFilled } from '@tabler/icons-react';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { filterReviewsByCountry } from '@/lib/app/reviewFilters';
import { MOCK_REVIEWS, REVIEW_COUNTRY_KEYS, REVIEW_TARGET } from '@/lib/mock/appMock';
import type { PastelTone, ReviewCountryFilter } from '@/lib/mock/appMock';
import SideTabs from './SideTabs';
import StageNotice from './StageNotice';
import PillChip from './ui/PillChip';
import { APP_TAP } from './ui/appStyles';

/** 프로필 원은 배경마다 어울리는 진한 텍스트 색을 쓴다. */
const TONE: Record<PastelTone, string> = {
  blush: 'bg-pastel-blush text-brand',
  mint: 'bg-pastel-mint text-mint-700',
  sand: 'bg-pastel-sand text-[#8A6A3E]',
  lilac: 'bg-pastel-lilac text-[#6B5B8A]',
};

/** 후기 화면의 좌측 패널. 우측 챗봇 패널과 헤더는 메인 화면 것을 그대로 쓴다. */
export default function ReviewsPanel() {
  const t = useTranslations('app.reviews');
  const tSignup = useTranslations('auth.signup');

  // 국가 필터는 이 화면 안에서만 쓰는 값이라 컴포넌트 상태로 둔다.
  const [country, setCountry] = useState<ReviewCountryFilter>('all');

  const reviews = useMemo(() => filterReviewsByCountry(MOCK_REVIEWS, country), [country]);

  return (
    <div className="flex flex-col gap-3 p-5">
      <SideTabs value="reviews" />
      <StageNotice />

      {/* 개수는 필터 결과를 따라간다. */}
      <p className="text-[14px] font-medium text-brand-soft">
        {t('summary', { product: REVIEW_TARGET.productName, count: reviews.length })}
      </p>

      {/* 국가 필터. 선택된 칩만 브랜드 배경으로 강조한다. */}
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

      {reviews.length === 0 ? (
        <p className="rounded-[11px] bg-white px-4 py-8 text-center text-[13px] leading-[1.6] text-ink-500">
          {t('empty')}
        </p>
      ) : (
        <ul aria-label={t('listLabel')} className="flex flex-col">
          {reviews.map((review) => (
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
                      TONE[review.tone],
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
      )}

      <Link
        href="/app/reviews/new"
        className={`flex w-full items-center justify-center rounded-[11px] bg-brand py-[14px] text-[15px] font-bold text-white ${APP_TAP}`}
      >
        {t('write')}
      </Link>
    </div>
  );
}
