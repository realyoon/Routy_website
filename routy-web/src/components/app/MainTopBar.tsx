'use client';

import { useTranslations } from 'next-intl';
import RoutyMark from '@/components/auth/RoutyMark';
import { Link } from '@/i18n/navigation';
import { GLOW_TAP } from './ui/appStyles';

/**
 * 메인 화면(/app) 전용 상단 고정 바. 페이저 바깥에 있어서 화면이 전환돼도 움직이지 않는다.
 * 좌측은 로고와 워드마크, 우측은 내정보 버튼 하나 (내 정보 화면으로 간다).
 * 후기는 상단 바가 아니라 인기 순위에서 제품을 눌러 들어간 제품 화면에서 보고 쓴다.
 */
export default function MainTopBar() {
  const t = useTranslations('app');
  const tCommon = useTranslations('common');

  return (
    <header className="flex h-[60px] shrink-0 items-center gap-2 border-b border-glow-outline bg-white px-4 font-glow">
      <Link href="/app" className={`flex items-center gap-2 rounded-[10px] ${GLOW_TAP}`}>
        <RoutyMark size={28} />
        <span className="font-wordmark text-[22px] font-bold leading-none tracking-[-0.5px] text-glow-ink">
          {tCommon('wordmark')}
        </span>
      </Link>

      <div className="flex-1" />

      {/* 내 정보 화면으로 간다. 로그아웃은 그 화면 맨 아래에 있다. */}
      <Link
        href="/app/me"
        className={`inline-flex h-[34px] items-center rounded-full bg-glow-primary px-[14px] text-[13.5px] font-extrabold leading-none text-glow-ink ${GLOW_TAP}`}
      >
        {t('header.myInfo')}
      </Link>
    </header>
  );
}
