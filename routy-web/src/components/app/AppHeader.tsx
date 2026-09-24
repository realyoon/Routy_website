'use client';

import { IconUser } from '@tabler/icons-react';
import { useLocale, useTranslations } from 'next-intl';
import RoutyMark from '@/components/auth/RoutyMark';
import { Link } from '@/i18n/navigation';
import { LOCALE_LABELS } from '@/i18n/routing';
import type { Locale } from '@/i18n/routing';
import MyPageButton from './MyPageButton';
import { APP_TAP } from './ui/appStyles';

/**
 * 세 화면이 공유하는 헤더.
 * 좌측(로고 + My Page)과 우측(언어 + 프로필) 사이를 flex-1 빈 공간으로 벌린다.
 */
export default function AppHeader() {
  const t = useTranslations('app.header');
  const tCommon = useTranslations('common');
  const locale = useLocale() as Locale;

  return (
    <header className="flex h-[52px] shrink-0 items-center gap-2.5 border-b border-edge bg-white px-4">
      <Link href="/app" className={`flex items-center gap-1.5 rounded-[8px] ${APP_TAP}`}>
        <RoutyMark size={24} />
        <span className="font-wordmark text-[17px] font-bold leading-none tracking-[-0.4px] text-brandBlack">
          {tCommon('wordmark')}
        </span>
      </Link>

      <MyPageButton />

      {/* 가운데 빈 공간 */}
      <div className="flex-1" />

      {/* 표시만 한다. 언어 전환은 로그인 화면의 언어 칩이 맡는다. */}
      <span className="text-[11px] font-bold text-ink-500" lang={locale}>
        {LOCALE_LABELS[locale]}
      </span>

      <button
        type="button"
        aria-label={t('profile')}
        className={`flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full bg-blush-100 text-brand ${APP_TAP}`}
      >
        <IconUser size={15} stroke={1.9} aria-hidden="true" />
      </button>
    </header>
  );
}
