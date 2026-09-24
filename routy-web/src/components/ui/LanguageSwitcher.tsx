'use client';

import { useTransition } from 'react';
import clsx from 'clsx';
import { useLocale } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { LOCALES, LOCALE_LABELS } from '@/i18n/routing';
import type { Locale } from '@/i18n/routing';
import Chip from './Chip';

export interface LanguageSwitcherProps {
  /** 스크린리더용 그룹 이름 */
  label?: string;
  dim?: boolean;
  className?: string;
}

/**
 * 같은 경로를 유지한 채 언어 접두사만 바꾼다.
 * 폼 입력값과 온보딩 선택은 zustand 스토어에 있어서 이 이동으로 사라지지 않는다.
 */
export default function LanguageSwitcher({ label, dim = false, className }: LanguageSwitcherProps) {
  const active = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const switchTo = (next: Locale) => {
    if (next === active) return;
    startTransition(() => {
      // replace 라서 뒤로가기 기록에 언어 전환이 쌓이지 않는다.
      router.replace(pathname, { locale: next, scroll: false });
    });
  };

  return (
    <div
      role="group"
      aria-label={label}
      aria-busy={isPending || undefined}
      className={clsx('grid w-full grid-cols-4 gap-1.5', className)}
    >
      {LOCALES.map((locale) => (
        <Chip
          key={locale}
          selected={locale === active}
          dim={dim}
          onClick={() => switchTo(locale)}
          compact
          fullWidth
          lang={locale}
        >
          {LOCALE_LABELS[locale]}
        </Chip>
      ))}
    </div>
  );
}
