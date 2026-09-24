'use client';

import { IconUser } from '@tabler/icons-react';
import { useLocale, useTranslations } from 'next-intl';
import RoutyMark from '@/components/auth/RoutyMark';
import { Link } from '@/i18n/navigation';
import { LOCALE_LABELS } from '@/i18n/routing';
import type { Locale } from '@/i18n/routing';
import MyPageButton from './MyPageButton';

/**
 * 세 화면이 공유하는 헤더.
 * 좌측(로고 + My Page)과 우측(언어 + 프로필) 사이를 flex-1 빈 공간으로 벌린다.
 */
export default function AppHeader() {
  const t = useTranslations('app.header');
  const tCommon = useTranslations('common');
  const locale = useLocale() as Locale;

  return (
    <header className="flex h-[64px] shrink-0 items-center gap-3 border-b border-lineSoft bg-white px-4 sm:px-6">
      <Link
        href="/app"
        className="ui-transition flex items-center gap-2 rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
      >
        <RoutyMark size={32} />
        <span className="font-wordmark text-[22px] font-bold leading-none tracking-[-0.5px] text-brandBlack">
          {tCommon('wordmark')}
        </span>
      </Link>

      <MyPageButton />

      {/* 가운데 빈 공간 */}
      <div className="flex-1" />

      {/* 1단계라 표시만 한다. 언어 전환은 로그인 화면의 언어 칩이 맡는다. */}
      <span className="text-[14px] font-bold text-ink-700" lang={locale}>
        {LOCALE_LABELS[locale]}
      </span>

      <button
        type="button"
        aria-label={t('profile')}
        className="ui-transition flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full border border-line bg-pink-50 text-pink-600 hover:bg-pink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
      >
        <IconUser size={19} stroke={1.8} aria-hidden="true" />
      </button>
    </header>
  );
}
