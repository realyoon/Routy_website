'use client';

import { useTranslations } from 'next-intl';
import ReviewFab from '@/components/app/ReviewFab';
import ReviewsPanel from '@/components/app/ReviewsPanel';
import ReviewsTopBar from '@/components/app/ReviewsTopBar';

/**
 * 화면 2 — 후기 목록. 메인 화면과 같은 웹앱 프레임이다.
 * 데스크톱(441px 이상)에서는 440px 폭으로 가운데 고정하고 양옆은 배경색과 1px 선으로 비운다.
 * 모바일에서는 꽉 채운다. 상단 바는 스크롤 영역 바깥, 작성 버튼은 프레임 안쪽 우측 하단에 떠 있다.
 */
export default function AppReviewsPage() {
  const t = useTranslations('app');

  return (
    <main className="h-[100dvh] bg-white min-[441px]:bg-frame-canvas">
      <div className="relative mx-auto flex h-full w-full max-w-[440px] flex-col overflow-hidden bg-white font-glow text-glow-ink min-[441px]:border-x min-[441px]:border-glow-outline">
        <ReviewsTopBar title={t('tabs.reviews')} backHref="/app" backLabel={t('reviews.back')} />

        <div className="min-h-0 flex-1 overflow-y-auto">
          <ReviewsPanel />
        </div>

        <ReviewFab />
      </div>
    </main>
  );
}
