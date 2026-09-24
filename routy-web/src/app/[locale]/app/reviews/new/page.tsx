'use client';

import { useState } from 'react';
import { IconArrowLeft, IconPlus, IconStar } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import AppHeader from '@/components/app/AppHeader';
import StageNotice from '@/components/app/StageNotice';
import { APP_FOCUS, APP_TAP } from '@/components/app/ui/appStyles';
import { Link } from '@/i18n/navigation';
import { MOCK_AUTHOR, REVIEW_TARGET } from '@/lib/mock/appMock';

/** 섹션 제목은 전부 같은 모양이다. */
const SECTION_LABEL = 'text-[11px] font-bold text-brand-deep';

/** 화면 3 — 후기 작성. 좌우 분할 없이 세로 한 컬럼 폼이다. */
export default function ReviewFormPage() {
  const t = useTranslations('app.reviewForm');
  const tSignup = useTranslations('auth.signup');

  // 본문은 실제로 타이핑되어야 한다. 별점과 사진, 등록은 아직 동작하지 않는다.
  const [body, setBody] = useState('');

  const authorRows = [
    { key: 'name', label: t('name'), value: MOCK_AUTHOR.name },
    { key: 'country', label: t('country'), value: tSignup(`countries.${MOCK_AUTHOR.country}`) },
    {
      key: 'skinType',
      label: t('skinType'),
      value: tSignup(`skinType.options.${MOCK_AUTHOR.skinType}.title`),
    },
  ];

  return (
    <div className="flex min-h-screen justify-center bg-mist p-4">
      <div className="flex min-h-[calc(100vh-32px)] w-full max-w-[800px] flex-col overflow-hidden rounded-[11px] border border-edge bg-white">
        <AppHeader />

        <main className="flex-1 overflow-y-auto px-5 py-4">
          <Link
            href="/app/reviews"
            className={`inline-flex items-center gap-1 rounded text-[10.5px] font-bold text-ink-500 ${APP_TAP}`}
          >
            <IconArrowLeft size={13} stroke={2} aria-hidden="true" />
            {t('back')}
          </Link>

          <h1 className="mt-2.5 text-[16px] font-bold leading-none text-ink-900">{t('title')}</h1>
          <p className="mt-1.5 text-[10.5px] text-brand-soft">{REVIEW_TARGET.productName}</p>

          <div className="mt-3">
            <StageNotice />
          </div>

          <form
            className="mt-5 flex flex-col gap-5"
            onSubmit={(event) => {
              // 아직 등록하지 않는다. 새로고침만 막는다.
              event.preventDefault();
            }}
          >
            <section className="flex flex-col gap-2">
              <h2 className={SECTION_LABEL}>{t('ratingLabel')}</h2>
              {/* 채우기는 동작을 붙이는 단계에서 처리한다. 지금은 전부 outline. */}
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={t('ratingStar', { n })}
                    className={`flex items-center justify-center rounded text-brand ${APP_TAP}`}
                  >
                    <IconStar size={26} stroke={1.6} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>

            <section className="flex flex-col gap-2">
              <label htmlFor="review-body" className={SECTION_LABEL}>
                {t('contentLabel')}
              </label>
              <textarea
                id="review-body"
                rows={5}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder={t('contentPlaceholder')}
                className={`w-full resize-none rounded-[9px] border border-edge bg-white p-2.5 text-[11px] leading-[1.6] text-ink-900 placeholder:text-ghost ${APP_FOCUS}`}
              />
            </section>

            <section className="flex flex-col gap-2">
              <h2 className={SECTION_LABEL}>{t('photoLabel')}</h2>
              <button
                type="button"
                className={`flex h-[72px] w-[72px] flex-col items-center justify-center gap-1 rounded-[9px] border border-dashed border-brand-line bg-blush-50 text-brand ${APP_TAP}`}
              >
                <IconPlus size={18} stroke={2} aria-hidden="true" />
                <span className="text-[9px] font-bold leading-none">{t('photoAdd')}</span>
              </button>
            </section>

            <section className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline gap-x-1.5">
                <h2 className={SECTION_LABEL}>{t('authorLabel')}</h2>
                <span className="text-[9px] text-ink-400">{t('authorNote')}</span>
              </div>

              {/* 프로필이 붙기 전까지는 읽기 전용이다. */}
              <div className="flex flex-col gap-2.5 rounded-[9px] bg-mist-tint p-3">
                {authorRows.map((row) => (
                  <div key={row.key} className="flex flex-col gap-1">
                    <label
                      htmlFor={`author-${row.key}`}
                      className="text-[9.5px] font-bold text-ink-500"
                    >
                      {row.label}
                    </label>
                    <input
                      id={`author-${row.key}`}
                      type="text"
                      value={row.value}
                      disabled
                      readOnly
                      className="h-[28px] w-full rounded-[7px] border border-edge bg-mist px-2.5 text-[10.5px] text-ink-400"
                    />
                  </div>
                ))}

                <p className="text-[9px] leading-[1.5] text-ink-400">{t('privacyNote')}</p>
              </div>
            </section>

            <div className="flex gap-2">
              <Link
                href="/app/reviews"
                className={`flex flex-1 items-center justify-center rounded-[9px] bg-mist py-[10px] text-[11.5px] font-bold text-ink-500 ${APP_TAP}`}
              >
                {t('cancel')}
              </Link>
              <button
                type="submit"
                className={`flex flex-[2] items-center justify-center rounded-[9px] bg-brand py-[10px] text-[11.5px] font-bold text-white ${APP_TAP}`}
              >
                {t('submit')}
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}
