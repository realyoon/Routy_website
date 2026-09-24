'use client';

import { IconStar, IconStarFilled } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import Chip from '@/components/ui/Chip';
import { Link } from '@/i18n/navigation';
import { MOCK_REVIEWS, REVIEW_COUNTRY_KEYS, REVIEW_TARGET } from '@/lib/mock/appMock';
import SideTabs from './SideTabs';
import StageNotice from './StageNotice';

/** 후기 화면의 좌측 패널. 우측 챗봇 패널과 헤더는 메인 화면 것을 그대로 쓴다. */
export default function ReviewsPanel() {
  const t = useTranslations('app.reviews');
  const tSignup = useTranslations('auth.signup');

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-5">
      <SideTabs value="reviews" />
      <StageNotice />

      <p className="text-[13.5px] font-bold text-ink-700">
        {t('summary', { product: REVIEW_TARGET.productName, count: REVIEW_TARGET.reviewCount })}
      </p>

      {/* 국가 필터. 나라가 늘어나면 가로로 스크롤된다. */}
      <div
        role="group"
        aria-label={t('countryLabel')}
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
      >
        {REVIEW_COUNTRY_KEYS.map((key) => (
          <Chip key={key} selected={key === 'all'} className="shrink-0">
            {t(`countries.${key}`)}
          </Chip>
        ))}
      </div>

      <ul aria-label={t('listLabel')} className="flex flex-col">
        {MOCK_REVIEWS.map((review) => (
          <li key={review.id} className="border-b border-lineSoft py-4 first:pt-0 last:border-b-0">
            <article className="flex flex-col gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-pink-100 text-[14px] font-bold text-pink-600"
                >
                  {review.initial}
                </span>

                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-[13.5px] font-bold text-ink-900">
                    {tSignup(`skinType.options.${review.skinType}.title`)} ·{' '}
                    {tSignup(`ageRanges.${review.ageBand}`)} ·{' '}
                    {tSignup(`countries.${review.country}`)}
                  </span>

                  <span className="flex items-center gap-1">
                    <span className="flex" aria-hidden="true">
                      {[1, 2, 3, 4, 5].map((n) =>
                        n <= review.score ? (
                          <IconStarFilled key={n} size={13} className="text-pink-600" />
                        ) : (
                          <IconStar key={n} size={13} stroke={1.8} className="text-ink-400" />
                        ),
                      )}
                    </span>
                    <span className="text-[12.5px] font-bold text-ink-700">
                      {review.score.toFixed(1)}
                    </span>
                    <span className="sr-only">{t('rating', { score: review.score })}</span>
                  </span>
                </span>
              </div>

              <p className="text-[12.5px] text-ink-500">
                {review.date} · {t('usage', { months: review.usageMonths })}
                {review.verified ? ` · ${t('verified')}` : ''}
              </p>

              <p className="text-[14px] leading-relaxed text-ink-900">{review.body}</p>

              {review.tags.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5">
                  {review.tags.map((tag) => (
                    <li
                      key={tag}
                      className="rounded-full bg-green-50 px-2.5 py-1 text-[12px] font-bold text-green-700"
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

      <Link
        href="/app/reviews/new"
        className="touch-target ui-transition flex h-[48px] w-full items-center justify-center rounded-[11px] bg-pink-600 px-5 text-[15px] font-bold text-white hover:bg-pink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
      >
        {t('write')}
      </Link>
    </div>
  );
}
