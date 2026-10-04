'use client';

import { IconArrowLeft } from '@tabler/icons-react';
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import AuthTabs from './AuthTabs';
import RoutyMark from './RoutyMark';

/** 진입 시 12px 위로 올라오며 페이드 인. 모션은 150~250ms, ease-out. */
const rise = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
};

/**
 * 로그인과 회원가입이 공유하는 앱 프레임.
 *
 * 441px 이상: 화면 가운데 440px 프레임. 둥근 모서리와 그림자, 바깥은 옅은 중성 배경.
 * 440px 이하: 모서리·그림자·바깥 여백 없이 뷰포트를 꽉 채운다.
 *
 * 위에서부터 상단 바(로고) → 탭 → 세로 스크롤 영역(폼) 순이다.
 * 탭은 스크롤 바깥에 두어 폼을 내려도 자리에 남는다.
 * 예전 좌측 브랜드 패널(AuthBrandPanel)은 이 프레임에서 쓰지 않는다.
 *
 * 글꼴은 최상위의 font-glow 로 이 프레임 안에서만 Plus Jakarta Sans 를 쓴다.
 * 전역 Pretendard 는 서비스 화면도 쓰므로 건드리지 않는다.
 */
export default function AuthShell({
  tab,
  children,
}: {
  tab: 'login' | 'signup';
  children: ReactNode;
}) {
  const tCommon = useTranslations('common');

  return (
    <main className="min-h-[100dvh] bg-white font-glow text-glow-ink min-[441px]:flex min-[441px]:items-center min-[441px]:justify-center min-[441px]:bg-frame-canvas min-[441px]:px-4 min-[441px]:py-6">
      <motion.div
        {...rise}
        transition={{ duration: 0.24, ease: 'easeOut' }}
        className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white min-[441px]:h-[min(880px,calc(100dvh_-_48px))] min-[441px]:max-w-[440px] min-[441px]:rounded-[30px] min-[441px]:shadow-frame"
      >
        {/* 상단 바 — 시작 화면으로 돌아가는 화살표, 작은 로고와 워드마크 */}
        <header className="flex h-[60px] shrink-0 items-center gap-2 pl-3 pr-6">
          <Link
            href="/"
            aria-label={tCommon('backToStart')}
            className="hover-fade flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[14px] text-glow-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow-primary focus-visible:ring-offset-2"
          >
            <IconArrowLeft size={22} stroke={2} aria-hidden="true" />
          </Link>
          <RoutyMark size={32} />
          <span className="font-wordmark text-[22px] font-bold leading-none tracking-[-0.3px] text-glow-ink">
            {tCommon('wordmark')}
          </span>
        </header>

        <div className="shrink-0 px-6 pb-3">
          <AuthTabs value={tab} />
        </div>

        {/* 탭 아래 폼이 쌓이는 스크롤 영역 */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8 pt-3">{children}</div>
      </motion.div>
    </main>
  );
}
