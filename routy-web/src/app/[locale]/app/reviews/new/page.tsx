'use client';

import { useState } from 'react';
import { IconArrowLeft, IconPlus, IconStar } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import AppHeader from '@/components/app/AppHeader';
import StageNotice from '@/components/app/StageNotice';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { Link } from '@/i18n/navigation';
import { MOCK_AUTHOR, REVIEW_TARGET } from '@/lib/mock/appMock';

/** 화면 3 — 후기 작성. 좌우 분할 없이 세로 한 컬럼 폼이다. */
export default function ReviewFormPage() {
  const t = useTranslations('app.reviewForm');
  const tSignup = useTranslations('auth.signup');

  // 본문은 실제로 타이핑되어야 한다. 별점과 사진, 등록은 1단계라 아직 동작하지 않는다.
  const [body, setBody] = useState('');

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AppHeader />

      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-6 sm:px-6">
        <Link
          href="/app/reviews"
          className="ui-transition inline-flex items-center gap-1.5 rounded text-[14px] font-bold text-ink-700 hover:text-pink-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
        >
          <IconArrowLeft size={17} stroke={2} aria-hidden="true" />
          {t('back')}
        </Link>

        <h1 className="mt-4 text-[24px] font-bold leading-tight text-ink-900">{t('title')}</h1>
        <p className="mt-1 text-[14px] text-ink-700">{REVIEW_TARGET.productName}</p>

        <div className="mt-4">
          <StageNotice />
        </div>

        <form
          className="mt-6 flex flex-col gap-7"
          onSubmit={(event) => {
            // 1단계라 등록하지 않는다. 새로고침만 막는다.
            event.preventDefault();
          }}
        >
          <section className="flex flex-col gap-2">
            <h2 className="text-[15px] font-bold text-ink-900">{t('ratingLabel')}</h2>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={t('ratingStar', { n })}
                  className="ui-transition flex h-[40px] w-[40px] items-center justify-center rounded-[10px] text-ink-400 hover:bg-pink-50 hover:text-pink-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
                >
                  <IconStar size={26} stroke={1.6} aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <label htmlFor="review-body" className="text-[15px] font-bold text-ink-900">
              {t('contentLabel')}
            </label>
            <textarea
              id="review-body"
              rows={6}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder={t('contentPlaceholder')}
              className="ui-transition w-full resize-y rounded-[11px] border border-line bg-white p-4 text-[15px] leading-relaxed text-ink-900 placeholder:text-ink-400 hover:border-pink-400 focus:border-pink-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
            />
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-[15px] font-bold text-ink-900">{t('photoLabel')}</h2>
            <button
              type="button"
              aria-label={t('photoAdd')}
              className="ui-transition flex h-[96px] w-[96px] flex-col items-center justify-center gap-1 rounded-[14px] border-[1.5px] border-dashed border-[#E0B9C6] bg-[#F7ECF0] text-pink-600 hover:bg-pink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
            >
              <IconPlus size={24} stroke={1.8} aria-hidden="true" />
            </button>
          </section>

          <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h2 className="text-[15px] font-bold text-ink-900">{t('authorLabel')}</h2>
              <span className="text-[12.5px] text-ink-500">{t('authorNote')}</span>
            </div>

            {/* 프로필이 붙기 전까지는 읽기 전용이다. */}
            <div className="flex flex-col gap-1">
              <Input label={t('name')} value={MOCK_AUTHOR.name} disabled readOnly />
              <Input
                label={t('country')}
                value={tSignup(`countries.${MOCK_AUTHOR.country}`)}
                disabled
                readOnly
              />
              <Input
                label={t('skinType')}
                value={tSignup(`skinType.options.${MOCK_AUTHOR.skinType}.title`)}
                disabled
                readOnly
              />
            </div>
          </section>

          <div className="flex gap-2">
            <Link
              href="/app/reviews"
              className="touch-target ui-transition flex h-[48px] flex-1 items-center justify-center rounded-[11px] border border-line bg-white px-5 text-[15px] font-bold text-ink-900 hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
            >
              {t('cancel')}
            </Link>
            <Button type="submit" variant="primary" className="flex-[2]">
              {t('submit')}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
