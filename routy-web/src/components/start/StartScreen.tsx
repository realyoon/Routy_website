'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import RoutyMark from '@/components/auth/RoutyMark';
import LanguageSwitcher from '@/components/ui/LanguageSwitcher';
import HeroPanel from './HeroPanel';
import ProductGoalsPanel from './ProductGoalsPanel';

/**
 * 로그인 전 서비스 소개(온보딩) 화면. 상단 고정 바 아래로 화면 1(히어로)과 화면 2(제품 목표)가 세로로 넘어간다.
 * 페이징은 /app 메인의 ChatRankingPager 와 같은 scroll-snap(y mandatory + stop always) 패턴이라
 * 두 화면이 반쯤 걸친 채로 멈추지 않는다.
 * 데스크톱(441px 이상)에서는 440px 폭으로 가운데 고정하고, 모바일에서는 꽉 채운다.
 */
export default function StartScreen() {
  const tCommon = useTranslations('common');
  const goalsRef = useRef<HTMLElement>(null);

  const showGoals = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    goalsRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <main className="h-[100dvh] bg-white min-[441px]:bg-frame-canvas">
      <div className="mx-auto flex h-full w-full max-w-[440px] flex-col overflow-hidden bg-white font-glow text-glow-ink min-[441px]:border-x min-[441px]:border-glow-outline">
        <header className="flex h-[64px] shrink-0 items-center gap-3 border-b border-glow-outline bg-white px-4">
          <div className="flex shrink-0 items-center gap-2">
            <RoutyMark size={30} />
            <span className="font-wordmark text-[22px] font-extrabold leading-none tracking-[-0.5px] text-glow-ink min-[400px]:text-[26px]">
              {tCommon('wordmark')}
            </span>
          </div>

          <div className="ml-auto min-w-0 max-w-[272px] flex-1">
            {/*
             * 헤더 한 줄에 4개를 넣느라 칩 크기만 바깥에서 줄인다. 전환 로직은 기존 그대로다.
             * 이 화면에서만 언어 칩의 hover-fade 를 끄고(opacity 100 유지), 선택된 언어만 800 으로 굵게 한다.
             * Chip 자체는 로그인·회원가입이 같이 쓰므로 건드리지 않고 바깥 선택자로 덮는다.
             */}
            <LanguageSwitcher
              label={tCommon('languageLabel')}
              className="[&>button]:h-[32px] [&>button]:px-1 [&>button]:text-[11px] [&>button]:font-medium [&>button:hover]:opacity-100 [&>button[aria-pressed=true]]:font-extrabold min-[400px]:[&>button]:text-[12px]"
            />
          </div>
        </header>

        <div className="min-h-0 flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <HeroPanel onShowIntro={showGoals} />
          <ProductGoalsPanel ref={goalsRef} />
        </div>
      </div>
    </main>
  );
}
