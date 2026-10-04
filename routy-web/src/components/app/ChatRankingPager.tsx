'use client';

import { useRef } from 'react';
import { IconChevronDown } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';
import ChatPanel from './ChatPanel';
import RankingPanel from './RankingPanel';
import { GLOW_TAP } from './ui/appStyles';

/**
 * 챗봇 화면 ↔ 인기순위 화면을 세로로 넘기는 페이저.
 * scroll-snap(y mandatory + stop always)이라 한 번 내리면 다음 화면으로 완전히 넘어가고,
 * 두 화면이 반쯤 걸친 채로 멈추지 않는다.
 * 각 화면은 페이저 높이를 꽉 채우고, 넘치는 내용은 그 화면 안에서만 스크롤된다.
 */
export default function ChatRankingPager() {
  const t = useTranslations('app.pager');
  const rankingRef = useRef<HTMLDivElement>(null);

  const showRanking = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rankingRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-0 flex-1 font-glow text-glow-ink snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {/* 챗봇 화면. 로그인 직후 처음 보이는 화면이다. */}
      <div className="flex h-full snap-start snap-always flex-col">
        <ChatPanel palette="glow" />
        <div className="flex shrink-0 justify-center bg-white pb-3">
          <button
            type="button"
            onClick={showRanking}
            className={`inline-flex h-[32px] items-center gap-1 rounded-full border border-glow-outlineTint bg-glow-surface px-[14px] text-[13px] font-bold leading-none text-glow-ink ${GLOW_TAP}`}
          >
            {t('viewRanking')}
            <IconChevronDown size={16} stroke={2.2} aria-hidden="true" className="text-glow-primary" />
          </button>
        </div>
      </div>

      {/* 인기순위 화면. 맨 위에서 더 올리면 스크롤이 페이저로 넘어가 챗봇 화면으로 돌아간다. */}
      <div
        ref={rankingRef}
        className="h-full snap-start snap-always overflow-y-auto bg-white"
      >
        <RankingPanel />
      </div>
    </div>
  );
}
